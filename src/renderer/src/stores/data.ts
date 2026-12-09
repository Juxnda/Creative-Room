import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import { appStorage, uid } from '../lib/storage'
import { dayKey } from '../lib/time'

// Todos los datos del usuario se guardan en su PC (archivo JSON en la carpeta de la app).
const opts = <T,>(name: string, version = 1) => ({ name: `cr:${name}`, storage: appStorage as unknown as PersistStorage<T>, version })

// ---------------- ajustes ----------------
export interface City { name: string; lat: number; lon: number }
interface Settings {
  youtubeKey: string
  city: City | null
  autoLamp: boolean
  pomodoro: { work: number; short: number; long: number; cycles: number }
  gamesOnlyOnBreak: boolean
  set: (p: Partial<Omit<Settings, 'set'>>) => void
}
export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      youtubeKey: '',
      city: null,
      autoLamp: false,
      pomodoro: { work: 25, short: 5, long: 15, cycles: 4 },
      gamesOnlyOnBreak: false,
      set: (p) => set(p)
    }),
    opts<Settings>('settings')
  )
)

// ---------------- música ----------------
export interface Track { videoId: string; title: string; channel: string; thumb: string }
export interface Playlist { id: string; name: string; items: Track[] }
export interface Radio { id: string; name: string; videoId: string }
interface Music {
  playlists: Playlist[]
  radios: Radio[]
  searchCache: Record<string, { t: number; results: Track[] }>
  minutesListened: number
  addPlaylist: (name: string) => string
  removePlaylist: (id: string) => void
  renamePlaylist: (id: string, name: string) => void
  addToPlaylist: (id: string, t: Track) => void
  removeFromPlaylist: (id: string, index: number) => void
  moveInPlaylist: (id: string, from: number, to: number) => void
  addRadio: (r: Omit<Radio, 'id'>) => void
  removeRadio: (id: string) => void
  cacheSearch: (q: string, results: Track[]) => void
  addMinutes: (m: number) => void
}
const DEFAULT_RADIOS: Radio[] = [
  { id: 'lofi-girl', name: 'Lofi Girl · beats para estudiar', videoId: 'rFZHOHl-L8A' },
  { id: 'synthwave', name: 'Lofi Girl · synthwave', videoId: '4xDzrJKXOOY' }
]
export const useMusic = create<Music>()(
  persist(
    (set) => ({
      playlists: [{ id: 'fav', name: 'Favoritas', items: [] }],
      radios: DEFAULT_RADIOS,
      searchCache: {},
      minutesListened: 0,
      addPlaylist: (name) => {
        const id = uid()
        set((s) => ({ playlists: [...s.playlists, { id, name, items: [] }] }))
        return id
      },
      removePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
      renamePlaylist: (id, name) => set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? { ...p, name } : p)) })),
      addToPlaylist: (id, t) =>
        set((s) => ({ playlists: s.playlists.map((p) => (p.id === id && !p.items.some((i) => i.videoId === t.videoId) ? { ...p, items: [...p.items, t] } : p)) })),
      removeFromPlaylist: (id, index) =>
        set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? { ...p, items: p.items.filter((_, i) => i !== index) } : p)) })),
      moveInPlaylist: (id, from, to) =>
        set((s) => ({
          playlists: s.playlists.map((p) => {
            if (p.id !== id) return p
            const items = [...p.items]
            const [it] = items.splice(from, 1)
            items.splice(to, 0, it)
            return { ...p, items }
          })
        })),
      addRadio: (r) => set((s) => ({ radios: [...s.radios, { ...r, id: uid() }] })),
      removeRadio: (id) => set((s) => ({ radios: s.radios.filter((r) => r.id !== id) })),
      cacheSearch: (q, results) =>
        set((s) => {
          const entries = Object.entries({ ...s.searchCache, [q]: { t: Date.now(), results } })
            .sort((a, b) => b[1].t - a[1].t)
            .slice(0, 40)
          return { searchCache: Object.fromEntries(entries) }
        }),
      addMinutes: (m) => set((s) => ({ minutesListened: s.minutesListened + m }))
    }),
    {
      ...opts<Music>('music', 2),
      // v2: las transmisiones de Lofi Girl cambiaron de enlace
      migrate: (state) => {
        const s = state as Music
        const dead = new Set(['jfKfPfyJRdk', 'nWjC1RnLYbM'])
        const radios = (s.radios ?? []).filter((r) => !dead.has(r.videoId))
        for (const r of DEFAULT_RADIOS) if (!radios.some((x) => x.videoId === r.videoId)) radios.unshift(r)
        return { ...s, radios }
      }
    }
  )
)

// ---------------- tablero ----------------
export interface Sketch { id: string; name: string; scene: string; updatedAt: number }
export interface Note { id: string; text: string; color: string; x: number; y: number; w: number; h: number; pinned: boolean; tags: string[]; createdAt: number }
interface Board {
  sketches: Sketch[]
  notes: Note[]
  saveSketch: (s: Sketch) => void
  removeSketch: (id: string) => void
  addNote: (p?: Partial<Note>) => string
  updateNote: (id: string, p: Partial<Note>) => void
  removeNote: (id: string) => void
}
export const NOTE_COLORS = ['#f7d65c', '#f59ab5', '#8fd3f0', '#b6e388', '#f6a85c', '#c9b6f2']
export const useBoard = create<Board>()(
  persist(
    (set) => ({
      sketches: [],
      notes: [],
      saveSketch: (sk) => set((s) => ({ sketches: s.sketches.some((x) => x.id === sk.id) ? s.sketches.map((x) => (x.id === sk.id ? sk : x)) : [sk, ...s.sketches] })),
      removeSketch: (id) => set((s) => ({ sketches: s.sketches.filter((x) => x.id !== id) })),
      addNote: (p) => {
        const id = uid()
        set((s) => ({
          notes: [
            ...s.notes,
            { id, text: '', color: NOTE_COLORS[s.notes.length % NOTE_COLORS.length], x: 40 + (s.notes.length % 6) * 30, y: 40 + (s.notes.length % 5) * 30, w: 190, h: 170, pinned: false, tags: [], createdAt: Date.now(), ...p }
          ]
        }))
        return id
      },
      updateNote: (id, p) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...p } : n)) })),
      removeNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }))
    }),
    opts<Board>('board')
  )
)

// ---------------- descanso ----------------
export type Phase = 'idle' | 'work' | 'short' | 'long'
export interface FocusSession { start: number; minutes: number; type: 'work' | 'short' | 'long'; taskId?: string }
interface Rest {
  phase: Phase
  endsAt: number
  pausedLeft: number | null
  cycle: number
  sessions: FocusSession[]
  breaths: number
  solitaire: { wins: number; played: number; bestTime: number | null; daily: Record<string, number> }
  shooter: { best: number; runs: number; bossKills: number }
  set: (p: Partial<Omit<Rest, 'set' | 'logSession'>>) => void
  logSession: (s: FocusSession) => void
}
export const useRest = create<Rest>()(
  persist(
    (set) => ({
      phase: 'idle',
      endsAt: 0,
      pausedLeft: null,
      cycle: 0,
      sessions: [],
      breaths: 0,
      solitaire: { wins: 0, played: 0, bestTime: null, daily: {} },
      shooter: { best: 0, runs: 0, bossKills: 0 },
      set: (p) => set(p),
      logSession: (x) => set((s) => ({ sessions: [...s.sessions, x].slice(-2000) }))
    }),
    opts<Rest>('rest')
  )
)

// ---------------- librería ----------------
export interface Idea { id: string; text: string; fav: boolean }
export interface IdeaSession { id: string; mode: string; topic: string; prompts: string[]; ideas: Idea[]; date: number }
export interface Brief { id: string; fields: Record<string, string>; level: 'rapido' | 'normal' | 'reto'; status: 'pendiente' | 'en curso' | 'terminado'; notes: string; result?: string; createdAt: number }
export interface LibImage { id: string; url: string; collectionId: string; palette: string[]; createdAt: number }
export interface Palette { id: string; name: string; colors: string[] }
interface Library {
  ideaSessions: IdeaSession[]
  briefs: Brief[]
  collections: { id: string; name: string }[]
  images: LibImage[]
  palettes: Palette[]
  saveSession: (s: IdeaSession) => void
  removeSession: (id: string) => void
  saveBrief: (b: Brief) => void
  removeBrief: (id: string) => void
  addCollection: (name: string) => string
  removeCollection: (id: string) => void
  addImage: (i: LibImage) => void
  removeImage: (id: string) => void
  savePalette: (p: Palette) => void
  removePalette: (id: string) => void
}
export const useLibrary = create<Library>()(
  persist(
    (set) => ({
      ideaSessions: [],
      briefs: [],
      collections: [{ id: 'general', name: 'General' }],
      images: [],
      palettes: [],
      saveSession: (x) => set((s) => ({ ideaSessions: s.ideaSessions.some((i) => i.id === x.id) ? s.ideaSessions.map((i) => (i.id === x.id ? x : i)) : [x, ...s.ideaSessions] })),
      removeSession: (id) => set((s) => ({ ideaSessions: s.ideaSessions.filter((i) => i.id !== id) })),
      saveBrief: (b) => set((s) => ({ briefs: s.briefs.some((i) => i.id === b.id) ? s.briefs.map((i) => (i.id === b.id ? b : i)) : [b, ...s.briefs] })),
      removeBrief: (id) => set((s) => ({ briefs: s.briefs.filter((i) => i.id !== id) })),
      addCollection: (name) => {
        const id = uid()
        set((s) => ({ collections: [...s.collections, { id, name }] }))
        return id
      },
      removeCollection: (id) => set((s) => ({ collections: s.collections.filter((c) => c.id !== id), images: s.images.map((i) => (i.collectionId === id ? { ...i, collectionId: 'general' } : i)) })),
      addImage: (i) => set((s) => ({ images: [i, ...s.images] })),
      removeImage: (id) => set((s) => ({ images: s.images.filter((i) => i.id !== id) })),
      savePalette: (p) => set((s) => ({ palettes: s.palettes.some((x) => x.id === p.id) ? s.palettes.map((x) => (x.id === p.id ? p : x)) : [p, ...s.palettes] })),
      removePalette: (id) => set((s) => ({ palettes: s.palettes.filter((p) => p.id !== id) }))
    }),
    opts<Library>('library')
  )
)

// ---------------- tareas ----------------
export type Column = 'todo' | 'doing' | 'done'
export interface Task { id: string; title: string; project: string; column: Column; priority: 'baja' | 'media' | 'alta'; due?: string; doneAt?: number; createdAt: number }
interface Tasks {
  tasks: Task[]
  currentId: string | null
  add: (t: Pick<Task, 'title'> & Partial<Task>) => void
  update: (id: string, p: Partial<Task>) => void
  remove: (id: string) => void
  setCurrent: (id: string | null) => void
}
export const useTasks = create<Tasks>()(
  persist(
    (set) => ({
      tasks: [],
      currentId: null,
      add: (t) => set((s) => ({ tasks: [...s.tasks, { id: uid(), project: '', column: 'todo', priority: 'media', createdAt: Date.now(), ...t }] })),
      update: (id, p) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...p, doneAt: p.column === 'done' ? (t.doneAt ?? Date.now()) : p.column ? undefined : t.doneAt } : t))
        })),
      remove: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id), currentId: s.currentId === id ? null : s.currentId })),
      setCurrent: (id) => set({ currentId: id })
    }),
    opts<Tasks>('tasks')
  )
)

// ---------------- calendario ----------------
export interface CalEvent { id: string; title: string; date: string; time: string; remind: boolean; notified: boolean }
interface Calendar {
  events: CalEvent[]
  add: (e: Omit<CalEvent, 'id' | 'notified'>) => void
  update: (id: string, p: Partial<CalEvent>) => void
  remove: (id: string) => void
}
export const useCalendar = create<Calendar>()(
  persist(
    (set) => ({
      events: [],
      add: (e) => set((s) => ({ events: [...s.events, { ...e, id: uid(), notified: false }] })),
      update: (id, p) => set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...p } : e)) })),
      remove: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) }))
    }),
    opts<Calendar>('calendar')
  )
)

// ---------------- hábitos ----------------
export interface Habit { id: string; name: string; logs: string[]; createdAt: number }
interface Habits {
  habits: Habit[]
  add: (name: string) => void
  rename: (id: string, name: string) => void
  remove: (id: string) => void
  toggle: (id: string, day?: string) => void
}
export const useHabits = create<Habits>()(
  persist(
    (set) => ({
      habits: [],
      add: (name) => set((s) => ({ habits: [...s.habits, { id: uid(), name, logs: [], createdAt: Date.now() }] })),
      rename: (id, name) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, name } : h)) })),
      remove: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      toggle: (id, day = dayKey()) =>
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, logs: h.logs.includes(day) ? h.logs.filter((d) => d !== day) : [...h.logs, day] } : h)) }))
    }),
    opts<Habits>('habits')
  )
)

// ---------------- galería ----------------
export interface GalleryItem { id: string; url: string; title: string; description: string; date: number; source: 'propio' | 'brief' | 'captura' }
interface Gallery {
  items: GalleryItem[]
  add: (i: Omit<GalleryItem, 'id'>) => void
  update: (id: string, p: Partial<GalleryItem>) => void
  remove: (id: string) => void
}
export const useGallery = create<Gallery>()(
  persist(
    (set) => ({
      items: [],
      add: (i) => set((s) => ({ items: [{ ...i, id: uid() }, ...s.items] })),
      update: (id, p) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...p } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) }))
    }),
    opts<Gallery>('gallery')
  )
)

// ---------------- logros ----------------
interface Achievements {
  unlocked: Record<string, number>
  unlock: (id: string) => boolean
}
export const useAchievements = create<Achievements>()(
  persist(
    (set, get) => ({
      unlocked: {},
      unlock: (id) => {
        if (get().unlocked[id]) return false
        set((s) => ({ unlocked: { ...s.unlocked, [id]: Date.now() } }))
        return true
      }
    }),
    opts<Achievements>('achievements')
  )
)
