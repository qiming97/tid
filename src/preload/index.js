import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'


// Custom APIs for renderer
const api = {
    startServer: (port) => ipcRenderer.invoke('start-server', port),
    stopServer: () => ipcRenderer.send('stop-server'),
    getData: (url) => ipcRenderer.invoke('fetch-data', url),
    clearData: () => ipcRenderer.send('clear-data'),
    loadSuccess: (callback) => {
      return ipcRenderer.on('load-success', () => {
        callback()
      })
    }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
