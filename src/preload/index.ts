import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  getHistory: () => ipcRenderer.invoke('db:get-history'),
  clearHistory: () => ipcRenderer.invoke('db:clear'),
  deleteItem: (id: string) => ipcRenderer.invoke('db:delete-item', id),
  getSettings: () => ipcRenderer.invoke('db:get-settings'),
  updateSettings: (settings: any) => ipcRenderer.invoke('db:update-settings', settings),
  onNewItem: (callback: (item: any) => void) => {
    const subscription = (_: any, item: any) => callback(item)
    ipcRenderer.on('clipboard:new-item', subscription)
    return () => ipcRenderer.removeListener('clipboard:new-item', subscription)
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
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
