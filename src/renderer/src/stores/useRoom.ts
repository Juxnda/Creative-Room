import { create } from 'zustand'
import type { ObjectId } from '../objectRegistry'

export type LightMode = 'night' | 'day'
/** Lo que muestra el panel: un objeto de la habitación o la pantalla de ajustes. */
export type PanelId = ObjectId | 'ajustes'

interface RoomState {
  hovered: ObjectId | null
  active: PanelId | null
  mode: LightMode
  focusMode: boolean
  setHovered: (id: ObjectId | null) => void
  open: (id: PanelId) => void
  close: () => void
  toggleMode: () => void
  setMode: (m: LightMode) => void
  setFocusMode: (v: boolean) => void
}

export const useRoom = create<RoomState>((set) => ({
  hovered: null,
  active: null,
  mode: 'night',
  focusMode: false,
  setHovered: (id) => set({ hovered: id }),
  open: (id) => set({ active: id }),
  close: () => set({ active: null }),
  toggleMode: () => set((s) => ({ mode: s.mode === 'night' ? 'day' : 'night' })),
  setMode: (mode) => set({ mode }),
  setFocusMode: (focusMode) => set({ focusMode })
}))

// ---------- avisos breves (toasts) ----------
export interface Toast { id: number; title: string; body?: string; icon?: string }
interface ToastState {
  toasts: Toast[]
  push: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
}
let next = 1
export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = next++
    set((s) => ({ toasts: [...s.toasts, { ...t, id }].slice(-4) }))
    setTimeout(() => get().dismiss(id), 5200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}))
export const toast = (title: string, body?: string, icon?: string): void => useToasts.getState().push({ title, body, icon })
