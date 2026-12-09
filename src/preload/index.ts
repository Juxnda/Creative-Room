import { contextBridge } from 'electron'

// Puente seguro entre la ventana y el proceso principal.
// Aquí se irán agregando las funciones de base de datos, YouTube, clima, etc.
const api = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome
  }
}

contextBridge.exposeInMainWorld('creativeRoom', api)

export type CreativeRoomApi = typeof api
