import { contextBridge, ipcRenderer } from 'electron'

// Puente seguro entre la ventana y el proceso principal.
const api = {
  platform: process.platform,
  store: {
    get: (key: string): Promise<string | null> => ipcRenderer.invoke('store:get', key),
    set: (key: string, value: string): Promise<void> => ipcRenderer.invoke('store:set', key, value),
    remove: (key: string): Promise<void> => ipcRenderer.invoke('store:remove', key)
  },
  media: {
    save: (bytes: Uint8Array, ext: string): Promise<string> => ipcRenderer.invoke('media:save', bytes, ext),
    remove: (url: string): Promise<void> => ipcRenderer.invoke('media:delete', url)
  },
  onQuickNote: (cb: () => void): (() => void) => {
    const handler = (): void => cb()
    ipcRenderer.on('quick-note', handler)
    return () => ipcRenderer.removeListener('quick-note', handler)
  }
}

contextBridge.exposeInMainWorld('creativeRoom', api)

export type CreativeRoomApi = typeof api
