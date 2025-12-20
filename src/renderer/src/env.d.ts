/// <reference types="vite/client" />

export interface IElectronAPI {
  loadPreferences: () => Promise<void>
}

// Ensure this matches the preload API exposure
export interface API {
  getHistory: () => Promise<any[]>
  clearHistory: () => Promise<void>
  deleteItem: (id: string) => Promise<void>
  getSettings: () => Promise<any>
  updateSettings: (settings: any) => Promise<void>
  onNewItem: (callback: (item: any) => void) => () => void
}

declare global {
  interface Window {
    electron: IElectronAPI
    api: API
  }
}
