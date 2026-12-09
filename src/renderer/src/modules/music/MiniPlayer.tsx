import { useEffect, useRef, useState } from 'react'
import { useMusic } from '../../stores/data'
import { usePlayer } from './player'

// Tipos mínimos de la API de reproductor de YouTube.
interface YTPlayer {
  loadVideoById: (id: string) => void
  playVideo: () => void
  pauseVideo: () => void
  stopVideo: () => void
  setVolume: (v: number) => void
  getCurrentTime: () => number
  getDuration: () => number
  seekTo: (s: number, allow: boolean) => void
  destroy: () => void
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer; PlayerState: Record<string, number> }
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<void> | null = null
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  apiPromise ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve()
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(s)
  })
  return apiPromise
}

export const playerControls: { seek?: (s: number) => void } = {}

/**
 * Reproductor siempre presente (abajo a la izquierda): sigue sonando aunque cierres el panel.
 * El video de YouTube se mantiene visible porque así lo exigen sus condiciones de uso.
 */
export function MiniPlayer(): React.JSX.Element | null {
  const p = usePlayer()
  const host = useRef<HTMLDivElement>(null)
  const yt = useRef<YTPlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState({ t: 0, d: 0 })
  const audioEl = useRef<HTMLAudioElement>(null)
  const loadedId = useRef<string | null>(null)

  const track = p.source === 'youtube' ? p.queue[p.index] : null
  const local = p.source === 'local' ? p.localQueue[p.localIndex] : null
  const hasSomething = !!track || !!local

  // crear el reproductor de YouTube cuando haga falta
  useEffect(() => {
    if (p.source !== 'youtube' || !track || yt.current) return
    let cancelled = false
    void loadApi().then(() => {
      if (cancelled || !host.current || !window.YT) return
      const div = document.createElement('div')
      host.current.appendChild(div)
      yt.current = new window.YT.Player(div, {
        width: '100%',
        height: '100%',
        videoId: track.videoId,
        playerVars: { autoplay: usePlayer.getState().playing ? 1 : 0, playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin.startsWith('http') ? location.origin : undefined },
        events: {
          onReady: () => {
            loadedId.current = track.videoId
            setReady(true)
            yt.current?.setVolume(usePlayer.getState().volume)
            if (usePlayer.getState().playing) yt.current?.playVideo()
          },
          onStateChange: (e: { data: number }) => {
            const S = window.YT?.PlayerState ?? {}
            if (e.data === S.ENDED) usePlayer.getState().next()
            if (e.data === S.PLAYING) {
              setError(null)
              usePlayer.getState().setPlaying(true)
            }
            if (e.data === S.PAUSED) usePlayer.getState().setPlaying(false)
          },
          onError: (e: { data: number }) => {
            const msg = e.data === 101 || e.data === 150 ? 'Este video no permite reproducirse fuera de YouTube.' : 'No se pudo reproducir este video.'
            setError(msg)
            setTimeout(() => usePlayer.getState().queue.length > 1 && usePlayer.getState().next(), 2500)
          }
        }
      })
    })
    return () => {
      cancelled = true
    }
  }, [p.source, track])

  // cambiar de video
  useEffect(() => {
    if (!ready || !yt.current || !track) return
    if (loadedId.current !== track.videoId) {
      loadedId.current = track.videoId
      setError(null)
      yt.current.loadVideoById(track.videoId)
    }
  }, [ready, track])

  // play/pausa y volumen
  useEffect(() => {
    if (p.source === 'youtube' && ready && yt.current) {
      if (p.playing) yt.current.playVideo()
      else yt.current.pauseVideo()
    }
    if (p.source !== 'youtube' && ready && yt.current) yt.current.pauseVideo()
  }, [p.playing, p.source, ready])
  useEffect(() => {
    yt.current?.setVolume?.(p.volume)
    if (audioEl.current) audioEl.current.volume = p.volume / 100
  }, [p.volume, ready])

  // audio local
  useEffect(() => {
    const a = audioEl.current
    if (!a) return
    if (p.source === 'local' && local) {
      if (a.src !== local.url) a.src = local.url
      if (p.playing) void a.play().catch(() => undefined)
      else a.pause()
    } else a.pause()
  }, [p.source, local, p.playing])

  // progreso y minutos escuchados
  useEffect(() => {
    let acc = 0
    const id = setInterval(() => {
      const s = usePlayer.getState()
      if (s.source === 'youtube' && yt.current && ready) {
        try {
          setProgress({ t: yt.current.getCurrentTime(), d: yt.current.getDuration() })
        } catch {
          /* aún cargando */
        }
      } else if (audioEl.current) setProgress({ t: audioEl.current.currentTime, d: audioEl.current.duration || 0 })
      if (s.playing) {
        acc += 1
        if (acc >= 60) {
          acc = 0
          useMusic.getState().addMinutes(1)
        }
      }
    }, 1000)
    return () => clearInterval(id)
  }, [ready])

  playerControls.seek = (sec: number) => {
    if (usePlayer.getState().source === 'youtube') yt.current?.seekTo(sec, true)
    else if (audioEl.current) audioEl.current.currentTime = sec
  }

  const title = track?.title ?? local?.title ?? ''
  const fmt = (s: number): string => (isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––')

  return (
    <div className={`mini ${hasSomething ? '' : 'is-hidden'} ${p.miniCollapsed ? 'is-collapsed' : ''}`}>
      <div className="mini__video" ref={host} style={{ display: p.source === 'youtube' ? undefined : 'none' }} />
      {p.source === 'local' && <div className="mini__vinyl">💿</div>}
      <audio ref={audioEl} onEnded={() => usePlayer.getState().next()} hidden />
      <div className="mini__body">
        <div className="mini__title" title={title}>
          {(p.live || progress.d >= 12 * 3600) && <span className="badge badge--live">EN VIVO</span>} {title || 'Nada sonando'}
        </div>
        {error && <div className="mini__error">{error}</div>}
        {!p.live && progress.d < 12 * 3600 && (
          <div className="mini__progress">
            <span>{fmt(progress.t)}</span>
            <input type="range" min={0} max={Math.max(1, progress.d)} value={progress.t} onChange={(e) => playerControls.seek?.(Number(e.target.value))} />
            <span>{fmt(progress.d)}</span>
          </div>
        )}
        <div className="mini__controls">
          <button className="icon-btn" onClick={p.prev} title="Anterior">⏮</button>
          <button className="icon-btn icon-btn--big" onClick={() => p.setPlaying(!p.playing)} title={p.playing ? 'Pausa' : 'Reproducir'}>
            {p.playing ? '⏸' : '▶'}
          </button>
          <button className="icon-btn" onClick={p.next} title="Siguiente">⏭</button>
          <input className="mini__vol" type="range" min={0} max={100} value={p.volume} onChange={(e) => p.set({ volume: Number(e.target.value) })} title="Volumen" />
          <button className="icon-btn" onClick={() => p.set({ miniCollapsed: !p.miniCollapsed })} title={p.miniCollapsed ? 'Agrandar' : 'Achicar'}>
            {p.miniCollapsed ? '⤢' : '⤡'}
          </button>
          <button
            className="icon-btn"
            onClick={() => {
              p.setPlaying(false)
              p.stop()
            }}
            title="Cerrar reproductor"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}
