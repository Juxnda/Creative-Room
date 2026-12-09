import { create } from 'zustand'
import type { ObjectId } from '../objectRegistry'

export type LightMode = 'night' | 'day'

interface RoomState {
  hovered: ObjectId | null
  active: ObjectId | null
  mode: LightMode
  setHovered: (id: ObjectId | null) => void
  open: (id: ObjectId) => void
  close: () => void
  toggleMode: () => void
}

export const useRoom = create<RoomState>((set) => ({
  hovered: null,
  active: null,
  mode: 'night',
  setHovered: (id) => set({ hovered: id }),
  open: (id) => set({ active: id }),
  close: () => set({ active: null }),
  toggleMode: () => set((s) => ({ mode: s.mode === 'night' ? 'day' : 'night' }))
}))
