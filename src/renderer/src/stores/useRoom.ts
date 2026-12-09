import { create } from 'zustand'
import type { ObjectId } from '../objectRegistry'

interface RoomState {
  hovered: ObjectId | null
  active: ObjectId | null
  setHovered: (id: ObjectId | null) => void
  open: (id: ObjectId) => void
  close: () => void
}

export const useRoom = create<RoomState>((set) => ({
  hovered: null,
  active: null,
  setHovered: (id) => set({ hovered: id }),
  open: (id) => set({ active: id }),
  close: () => set({ active: null })
}))
