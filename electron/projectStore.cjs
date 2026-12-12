// Shared by the desktop app and scripts/devkit.mjs, so both write marks the same way.
const { execFileSync } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STATUSES = new Set(['done', 'na', 'gap'])
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES', 'EEXIST'])
const STALE_LOCK_MS = 5000

function dataDir() {
  if (process.env.DEVKIT_DATA_DIR) return process.env.DEVKIT_DATA_DIR
  if (process.platform === 'win32') return path.join(process.env.APPDATA, 'Dev Kit')
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Dev Kit')
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Dev Kit')
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

// Windows refuses to rename over a file another process is reading, so these calls get a few tries.
function retry(action) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return action()
    } catch (error) {
      if (!RETRY_CODES.has(error.code) || attempt >= 40) throw error
      sleep(25)
    }
  }
}

function writeJsonAtomic(file, value) {
  const temp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  retry(() => fs.renameSync(temp, file))
}

function withLock(file, action) {
  const lock = `${file}.lock`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  retry(() => {
    try {
      fs.closeSync(fs.openSync(lock, 'wx'))
    } catch (error) {
      // A writer that crashed must not block everyone after it.
      if (error.code === 'EEXIST' && Date.now() - fs.statSync(lock).mtimeMs > STALE_LOCK_MS) fs.rmSync(lock)
      throw error
    }
  })
  try {
    return action()
  } finally {
    fs.rmSync(lock, { force: true })
  }
}

// null means "no file yet". A file that exists but cannot be parsed throws, so nobody overwrites it.
function readJson(file) {
  let raw
  try {
    raw = retry(() => fs.readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  const value = JSON.parse(raw)
  if (!value || typeof value !== 'object') throw new Error(`${file} does not hold a JSON object.`)
  return value
}

function readState(file) {
  const data = readJson(file)
  return { statuses: { ...data?.statuses }, notes: { ...data?.notes } }
}

/** changes: { itemId: null to clear, or { status, by, reason, code, text } } */
function patchState(file, changes) {
  return withLock(file, () => {
    const { statuses, notes } = readState(file)
    const at = new Date().toISOString()
    for (const [id, change] of Object.entries(changes)) {
      if (!change || !STATUSES.has(change.status)) {
        delete statuses[id]
        delete notes[id]
        continue
      }
      const { status, ...note } = change
      statuses[id] = status
      notes[id] = { ...note, at }
    }
    writeJsonAtomic(file, { version: 1, updatedAt: at, statuses, notes })
    return { statuses, notes }
  })
}

function projectsFile(dir) {
  return path.join(dir, 'projects.json')
}

function marksFile(folder) {
  return path.join(folder, '.agent', 'devkit.json')
}

function listProjects(dir) {
  return readJson(projectsFile(dir))?.projects ?? []
}

function samePath(a, b) {
  const clean = (value) => (process.platform === 'win32' ? path.resolve(value).toLowerCase() : path.resolve(value))
  return clean(a) === clean(b)
}

// Marks are private notes. In a git repo that does not already ignore them, exclude them locally.
function keepOutOfGit(folder) {
  const git = (...args) => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()
  try {
    git('rev-parse', '--is-inside-work-tree')
  } catch {
    return false
  }
  try {
    git('check-ignore', '-q', '.agent/devkit.json')
    return false
  } catch {
    const exclude = path.resolve(folder, git('rev-parse', '--git-path', 'info/exclude'))
    const prefix = git('rev-parse', '--show-prefix')
    fs.mkdirSync(path.dirname(exclude), { recursive: true })
    fs.appendFileSync(exclude, `\n/${prefix}.agent/devkit.json*\n`)
    return true
  }
}

function addProject(dir, folder, name) {
  const root = path.resolve(folder)
  if (!fs.statSync(root).isDirectory()) throw new Error(`${root} is not a folder.`)
  const file = projectsFile(dir)
  return withLock(file, () => {
    const projects = listProjects(dir)
    const existing = projects.find((project) => samePath(project.path, root))
    if (existing) return { project: existing, excluded: false }
    const project = { id: crypto.randomUUID(), name: name || path.basename(root), path: root }
    writeJsonAtomic(file, { version: 1, projects: [...projects, project] })
    return { project, excluded: keepOutOfGit(root) }
  })
}

function removeProject(dir, id) {
  const file = projectsFile(dir)
  withLock(file, () => {
    writeJsonAtomic(file, { version: 1, projects: listProjects(dir).filter((project) => project.id !== id) })
  })
}

module.exports = {
  addProject,
  dataDir,
  listProjects,
  marksFile,
  patchState,
  projectsFile,
  readState,
  removeProject,
  writeJsonAtomic,
}
