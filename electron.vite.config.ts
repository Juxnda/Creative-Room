import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Excalidraw agrega esm.sh como respaldo para sus tipografías. La app las trae incluidas
// (public/fonts), así que el respaldo se apunta a la propia app: nunca se descarga nada de internet.
const excalidrawOffline = (): Plugin => ({
  name: 'excalidraw-offline-fonts',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@excalidraw') || !code.includes('https://esm.sh/')) return null
    return { code: code.replaceAll('`https://esm.sh/', '`${location.origin}/esm-fallback/'), map: null }
  }
})

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: {
      alias: { '@': resolve(__dirname, 'src/renderer/src') }
    },
    plugins: [excalidrawOffline(), react()]
  }
})
