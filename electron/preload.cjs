const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('devkit', {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  listProjects: () => ipcRenderer.invoke('projects:list'),
  markProject: (id, changes) => ipcRenderer.invoke('projects:mark', id, changes),
  addProject: () => ipcRenderer.invoke('projects:add'),
  removeProject: (id) => ipcRenderer.invoke('projects:remove', id),
  getCommandPath: () => ipcRenderer.invoke('app:command-path'),
  onProjectsChanged: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('projects:changed', listener)
    return () => ipcRenderer.removeListener('projects:changed', listener)
  },
  exportProgress: (data) => ipcRenderer.invoke('progress:export', data),
  importProgress: () => ipcRenderer.invoke('progress:import'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  onMenuCommand: (callback) => {
    const listener = (_event, command) => callback(command)
    ipcRenderer.on('menu:command', listener)
    return () => ipcRenderer.removeListener('menu:command', listener)
  },
  platform: process.platform,
})
