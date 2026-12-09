import { createJSONStorage, type StateStorage } from 'zustand/middleware'

// Guardado local: en la app de escritorio usa el archivo JSON del proceso principal;
// en un navegador normal (pruebas) cae a localStorage.
const bridge = typeof window !== 'undefined' ? window.creativeRoom : undefined

const raw: StateStorage = {
  getItem: async (name) => {
    if (bridge?.store) return bridge.store.get(name)
    return localStorage.getItem(name)
  },
  setItem: async (name, value) => {
    if (bridge?.store) return bridge.store.set(name, value)
    localStorage.setItem(name, value)
  },
  removeItem: async (name) => {
    if (bridge?.store) return bridge.store.remove(name)
    localStorage.removeItem(name)
  }
}

export const appStorage = createJSONStorage(() => raw)

/** Guarda una imagen elegida por el usuario y devuelve una URL que la app puede mostrar. */
export async function saveImage(file: Blob, ext = 'png'): Promise<string> {
  if (bridge?.media) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    return bridge.media.save(bytes, ext)
  }
  return new Promise((resolve) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.readAsDataURL(file)
  })
}

export async function removeImage(url: string): Promise<void> {
  if (bridge?.media && url.startsWith('crmedia://')) await bridge.media.remove(url)
}

export const extOf = (file: File): string => (file.name.split('.').pop() || file.type.split('/').pop() || 'png').toLowerCase()

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
