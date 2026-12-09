import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { appStorage } from '../../lib/storage'
import type { Track } from '../../stores/data'

// Estado de reproducción compartido por el panel de música y el mini reproductor.
export interface LocalTrack { url: string; title: string }
export type Source = 'youtube' | 'local'

interface Player {
  source: Source
  queue: Track[]
  index: number
  live: boolean // radio en vivo
  localQueue: LocalTrack[]
  localIndex: number
  playing: boolean
  volume: number
  shuffle: boolean
  repeat: boolean
  miniCollapsed: boolean
  playYouTube: (queue: Track[], index?: number, live?: boolean) => void
  playLocal: (queue: LocalTrack[], index?: number) => void
  setPlaying: (v: boolean) => void
  next: () => void
  prev: () => void
  set: (p: Partial<Pick<Player, 'volume' | 'shuffle' | 'repeat' | 'miniCollapsed' | 'playing'>>) => void
  stop: () => void
}

export const usePlayer = create<Player>()(
  persist(
    (set, get) => ({
      source: 'youtube',
      queue: [],
      index: 0,
      live: false,
      localQueue: [],
      localIndex: 0,
      playing: false,
      volume: 60,
      shuffle: false,
      repeat: true,
      miniCollapsed: false,
      playYouTube: (queue, index = 0, live = false) => set({ source: 'youtube', queue, index, live, playing: true }),
      playLocal: (localQueue, localIndex = 0) => set({ source: 'local', localQueue, localIndex, playing: true }),
      setPlaying: (playing) => set({ playing }),
      next: () => {
        const s = get()
        const len = s.source === 'youtube' ? s.queue.length : s.localQueue.length
        if (!len) return
        const cur = s.source === 'youtube' ? s.index : s.localIndex
        let n = s.shuffle && len > 1 ? (cur + 1 + Math.floor(Math.random() * (len - 1))) % len : cur + 1
        if (n >= len) {
          if (!s.repeat) return set({ playing: false })
          n = 0
        }
        set(s.source === 'youtube' ? { index: n, playing: true } : { localIndex: n, playing: true })
      },
      prev: () => {
        const s = get()
        const len = s.source === 'youtube' ? s.queue.length : s.localQueue.length
        if (!len) return
        const cur = s.source === 'youtube' ? s.index : s.localIndex
        const n = (cur - 1 + len) % len
        set(s.source === 'youtube' ? { index: n, playing: true } : { localIndex: n, playing: true })
      },
      set: (p) => set(p),
      stop: () => set({ queue: [], localQueue: [], playing: false })
    }),
    {
      name: 'cr:player',
      storage: appStorage,
      // los archivos locales solo existen durante la sesión
      partialize: (s) => ({ volume: s.volume, shuffle: s.shuffle, repeat: s.repeat, miniCollapsed: s.miniCollapsed, queue: s.queue, index: s.index, live: s.live }) as unknown as Player
    }
  )
)

export function currentTitle(): string {
  const s = usePlayer.getState()
  if (s.source === 'local') return s.localQueue[s.localIndex]?.title ?? ''
  return s.queue[s.index]?.title ?? ''
}

/** Extrae el id de un video de YouTube desde un enlace o un id suelto. */
export function parseVideoId(text: string): string | null {
  const t = text.trim()
  if (/^[\w-]{11}$/.test(t)) return t
  try {
    const u = new URL(t)
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1, 12) || null
    const v = u.searchParams.get('v')
    if (v && /^[\w-]{11}$/.test(v)) return v
    const m = u.pathname.match(/\/(embed|shorts|live)\/([\w-]{11})/)
    if (m) return m[2]
  } catch {
    /* no es un enlace */
  }
  return null
}

export const thumbOf = (videoId: string): string => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`

const decode = (s: string): string => {
  const el = document.createElement('textarea')
  el.innerHTML = s
  return el.value
}

/** Busca videos con la clave de la API de YouTube del usuario (gratis: 100 búsquedas al día). */
export async function searchYouTube(q: string, key: string): Promise<Track[]> {
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=20&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`
  const res = await fetch(url)
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message ?? `Error ${res.status}`)
  return (data.items ?? []).map((it: { id: { videoId: string }; snippet: { title: string; channelTitle: string; thumbnails?: { medium?: { url: string } } } }) => ({
    videoId: it.id.videoId,
    title: decode(it.snippet.title),
    channel: decode(it.snippet.channelTitle),
    thumb: it.snippet.thumbnails?.medium?.url ?? thumbOf(it.id.videoId)
  }))
}

/** Título de un video sin clave de API (oEmbed público). */
export async function videoInfo(videoId: string): Promise<Track> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}`)
    const d = await res.json()
    return { videoId, title: d.title ?? videoId, channel: d.author_name ?? '', thumb: thumbOf(videoId) }
  } catch {
    return { videoId, title: `Video ${videoId}`, channel: '', thumb: thumbOf(videoId) }
  }
}
