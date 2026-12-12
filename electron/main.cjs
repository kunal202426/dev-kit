const { app, BrowserWindow, Menu, dialog, ipcMain, screen, session, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const store = require('./projectStore.cjs')

const isMac = process.platform === 'darwin'
const appId = 'com.devkit.desktop'
const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
const isDev = !app.isPackaged

let mainWindow = null
let saveBoundsTimer = null

function userDataFile(name) {
  return path.join(app.getPath('userData'), name)
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJsonAtomic(file, value) {
  const temp = `${file}.tmp`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
}

const GENERAL = 'general'
const MAX_BYTES = 5 * 1024 * 1024

function attempt(action) {
  try {
    return { ok: true, ...action() }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Something went wrong.' }
  }
}

function marksFileFor(id) {
  if (id === GENERAL) return userDataFile('progress.json')
  const project = store.listProjects(app.getPath('userData')).find((entry) => entry.id === id)
  if (!project) throw new Error('That project is no longer in the list.')
  if (!fs.existsSync(project.path)) throw new Error(`The folder ${project.path} was not found.`)
  return store.marksFile(project.path)
}

function readProjects() {
  let projects = []
  try {
    projects = store.listProjects(app.getPath('userData'))
  } catch {
    // A damaged project list must not hide the general checklist.
  }
  return [{ id: GENERAL, name: 'General', path: '' }, ...projects].map((project) => {
    const file = project.id === GENERAL ? userDataFile('progress.json') : store.marksFile(project.path)
    const missing = project.id !== GENERAL && !fs.existsSync(project.path)
    try {
      return { ...project, ...store.readState(file), missing }
    } catch {
      return { ...project, statuses: {}, notes: {}, missing, broken: true }
    }
  })
}

// Coding agents write these files from outside the app, so changes are picked up by polling.
function watchProjects() {
  let previous = ''
  const stamp = (file) => {
    try {
      return fs.statSync(file).mtimeMs
    } catch {
      return 0
    }
  }
  setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    let projects = []
    try {
      projects = store.listProjects(app.getPath('userData'))
    } catch {
      return
    }
    const files = [store.projectsFile(app.getPath('userData')), ...projects.map((project) => store.marksFile(project.path))]
    const current = files.map(stamp).join(',')
    if (previous && current !== previous) mainWindow.webContents.send('projects:changed')
    previous = current
  }, 1000)
}

function isValidBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return false
  const { x, y, width, height } = bounds
  if (![x, y, width, height].every(Number.isFinite)) return false
  if (width < 720 || height < 520) return false
  const displays = screen.getAllDisplays()
  return displays.some((display) => {
    const area = display.workArea
    const overlapX = Math.max(0, Math.min(x + width, area.x + area.width) - Math.max(x, area.x))
    const overlapY = Math.max(0, Math.min(y + height, area.y + area.height) - Math.max(y, area.y))
    return overlapX >= 120 && overlapY >= 80
  })
}

function defaultBounds() {
  const { workArea } = screen.getPrimaryDisplay()
  const width = Math.min(1360, Math.round(workArea.width * 0.92))
  const height = Math.min(900, Math.round(workArea.height * 0.92))
  return {
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
  }
}

function loadWindowState() {
  const state = readJsonFile(userDataFile('window-state.json'))
  if (state && isValidBounds(state.bounds)) {
    return { bounds: state.bounds, isMaximized: Boolean(state.isMaximized) }
  }
  return { bounds: defaultBounds(), isMaximized: false }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const bounds = mainWindow.isMaximized() || mainWindow.isFullScreen() ? mainWindow.getNormalBounds() : mainWindow.getBounds()
  try {
    writeJsonAtomic(userDataFile('window-state.json'), {
      bounds,
      isMaximized: mainWindow.isMaximized(),
      updatedAt: new Date().toISOString(),
    })
  } catch {
    // Window state is a convenience only.
  }
}

function scheduleSaveWindowState() {
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer)
  saveBoundsTimer = setTimeout(saveWindowState, 350)
}

function sendMenuCommand(command) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('menu:command', command)
  }
}

function isSafeExternal(url) {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function installSecurityPolicy() {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => {
      event.preventDefault()
    })
    contents.setWindowOpenHandler(({ url }) => {
      if (isSafeExternal(url)) void shell.openExternal(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      if (isDev && url.startsWith(devUrl)) return
      if (!isDev && url.startsWith('file://') && url.endsWith('/dist/index.html')) return
      if (isSafeExternal(url)) {
        event.preventDefault()
        void shell.openExternal(url)
        return
      }
      event.preventDefault()
    })
  })
}

function installIpc() {
  ipcMain.handle('app:info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
  }))

  // The packaged app carries its own copy of the command, so agents do not need this repo.
  ipcMain.handle('app:command-path', () =>
    app.isPackaged
      ? path.join(process.resourcesPath, 'cli', 'scripts', 'devkit.mjs')
      : path.join(__dirname, '..', 'scripts', 'devkit.mjs'),
  )

  ipcMain.handle('projects:list', () => readProjects())

  // The renderer names a project by id only. Which file gets written is decided here.
  ipcMain.handle('projects:mark', (_event, id, changes) =>
    attempt(() => {
      if (!changes || typeof changes !== 'object' || JSON.stringify(changes).length > MAX_BYTES) {
        throw new Error('Nothing valid to save.')
      }
      store.patchState(marksFileFor(id), changes)
      return {}
    }),
  )

  ipcMain.handle('projects:add', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose a project folder',
      properties: ['openDirectory'],
    })
    if (picked.canceled || !picked.filePaths.length) return { ok: false, canceled: true }
    return attempt(() => store.addProject(app.getPath('userData'), picked.filePaths[0]))
  })

  ipcMain.handle('projects:remove', (_event, id) =>
    attempt(() => {
      store.removeProject(app.getPath('userData'), id)
      return {}
    }),
  )

  ipcMain.handle('progress:export', async (_event, data) => {
    try {
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Export Dev Kit progress',
        defaultPath: 'dev-kit-progress.json',
        filters: [{ name: 'JSON', extensions: ['json'] }],
      })
      if (result.canceled || !result.filePath) return { ok: false, canceled: true }
      writeJsonAtomic(result.filePath, data)
      return { ok: true, path: result.filePath }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Could not export progress.' }
    }
  })

  ipcMain.handle('progress:import', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Import Dev Kit progress',
        properties: ['openFile'],
        filters: [{ name: 'JSON', extensions: ['json'] }],
      })
      if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true }
      const file = result.filePaths[0]
      const stat = fs.statSync(file)
      if (stat.size > 5 * 1024 * 1024) return { ok: false, error: 'Progress file is too large.' }
      const data = readJsonFile(file)
      if (!data || typeof data !== 'object' || !data.statuses || typeof data.statuses !== 'object') {
        return { ok: false, error: 'This file does not look like a Dev Kit progress export.' }
      }
      return { ok: true, path: file, data }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Could not import progress.' }
    }
  })

  ipcMain.handle('shell:open-external', async (_event, url) => {
    if (!isSafeExternal(url)) return { ok: false, error: 'Only http and https links are allowed.' }
    try {
      await shell.openExternal(url)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Could not open link.' }
    }
  })
}

function buildMenu() {
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { label: 'Keyboard Shortcuts', click: () => sendMenuCommand('show-shortcuts') },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'Export Progress...', accelerator: 'CmdOrCtrl+Shift+E', click: () => sendMenuCommand('export-progress') },
        { label: 'Import Progress...', accelerator: 'CmdOrCtrl+Shift+I', click: () => sendMenuCommand('import-progress') },
        { type: 'separator' },
        { label: 'Reset All Progress...', click: () => sendMenuCommand('reset-all') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find...', accelerator: 'CmdOrCtrl+F', click: () => sendMenuCommand('find') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Increase Reading Size', accelerator: 'CmdOrCtrl+=', click: () => sendMenuCommand('font-increase') },
        { label: 'Decrease Reading Size', accelerator: 'CmdOrCtrl+-', click: () => sendMenuCommand('font-decrease') },
        { label: 'Reset Reading Size', accelerator: 'CmdOrCtrl+0', click: () => sendMenuCommand('font-reset') },
        { type: 'separator' },
        { label: 'Follow System Theme', click: () => sendMenuCommand('theme-system') },
        { label: 'Light Theme', click: () => sendMenuCommand('theme-light') },
        { label: 'Dark Theme', click: () => sendMenuCommand('theme-dark') },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Keyboard Shortcuts', click: () => sendMenuCommand('show-shortcuts') },
        { label: 'About Dev Kit', click: () => sendMenuCommand('about') },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createWindow() {
  const state = loadWindowState()
  const icon = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', 'build', 'icon.png')

  mainWindow = new BrowserWindow({
    ...state.bounds,
    minWidth: 900,
    minHeight: 560,
    show: false,
    title: 'Dev Kit',
    backgroundColor: '#f6f7fb',
    icon,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      devTools: true,
    },
  })

  mainWindow.once('ready-to-show', () => {
    if (state.isMaximized) mainWindow.maximize()
    mainWindow.show()
  })

  mainWindow.on('resize', scheduleSaveWindowState)
  mainWindow.on('move', scheduleSaveWindowState)
  mainWindow.on('close', saveWindowState)
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (isDev) {
    void mainWindow.loadURL(devUrl)
    if (process.env.DEVKIT_DEVTOOLS === '1') mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    app.setAppUserModelId(appId)
    app.setName('Dev Kit')
    installIpc()
    installSecurityPolicy()
    buildMenu()
    createWindow()
    watchProjects()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (!isMac) app.quit()
  })
}
