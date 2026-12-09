import { useRef, useState } from 'react'
import { useMusic, useSettings, type Track } from '../../stores/data'
import { useRoom } from '../../stores/useRoom'
import { ConfirmButton, Empty, InlineEdit, Tabs } from '../../ui/kit'
import { parseVideoId, searchYouTube, usePlayer, videoInfo } from './player'

type Tab = 'buscar' | 'listas' | 'radios' | 'local'
const DAY = 24 * 3600 * 1000

export function MusicModule(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('buscar')
  return (
    <div className="module">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'buscar', label: 'YouTube', icon: '🔎' },
          { id: 'listas', label: 'Mis listas', icon: '📀' },
          { id: 'radios', label: 'Radios lofi', icon: '📻' },
          { id: 'local', label: 'Mi música', icon: '💾' }
        ]}
      />
      {tab === 'buscar' && <Search />}
      {tab === 'listas' && <Playlists />}
      {tab === 'radios' && <Radios />}
      {tab === 'local' && <Local />}
    </div>
  )
}

function TrackRow({ t, onPlay, children, active, liProps }: { t: Track; onPlay: () => void; children?: React.ReactNode; active?: boolean; liProps?: React.LiHTMLAttributes<HTMLLIElement> }): React.JSX.Element {
  return (
    <li className={`track ${active ? 'is-active' : ''}`} {...liProps}>
      <button className="track__main" onClick={onPlay} title="Reproducir">
        <img src={t.thumb} alt="" loading="lazy" />
        <span className="track__text">
          <span className="track__title">{t.title}</span>
          <span className="track__sub">{t.channel}</span>
        </span>
      </button>
      <span className="track__actions">{children}</span>
    </li>
  )
}

function AddToPlaylist({ t }: { t: Track }): React.JSX.Element {
  const playlists = useMusic((s) => s.playlists)
  const add = useMusic((s) => s.addToPlaylist)
  const [done, setDone] = useState<string | null>(null)
  return (
    <select
      className="select select--sm"
      value=""
      title="Agregar a una lista"
      onChange={(e) => {
        if (!e.target.value) return
        add(e.target.value, t)
        setDone(playlists.find((p) => p.id === e.target.value)?.name ?? '')
        setTimeout(() => setDone(null), 1500)
      }}
    >
      <option value="">{done ? `✓ ${done}` : '+ lista'}</option>
      {playlists.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  )
}

function Search(): React.JSX.Element {
  const key = useSettings((s) => s.youtubeKey)
  const cache = useMusic((s) => s.searchCache)
  const cacheSearch = useMusic((s) => s.cacheSearch)
  const play = usePlayer((s) => s.playYouTube)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const openPanel = useRoom((s) => s.open)

  const run = async (): Promise<void> => {
    const text = q.trim()
    if (!text) return
    const id = parseVideoId(text)
    if (id) {
      setState('loading')
      const t = await videoInfo(id)
      setResults([t])
      setState('idle')
      return
    }
    if (!key) {
      setState('error')
      setMsg('Para buscar por nombre agrega tu clave gratuita de YouTube en Ajustes. Mientras tanto puedes pegar el enlace de cualquier video.')
      return
    }
    const k = text.toLowerCase()
    const hit = cache[k]
    if (hit && Date.now() - hit.t < DAY) {
      setResults(hit.results)
      return
    }
    setState('loading')
    try {
      const r = await searchYouTube(text, key)
      cacheSearch(k, r)
      setResults(r)
      setState('idle')
    } catch (e) {
      setState('error')
      setMsg(`YouTube respondió: ${(e as Error).message}`)
    }
  }

  return (
    <div className="stack">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <input className="input grow" placeholder="Busca una canción o pega un enlace de YouTube" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <button className="btn btn--primary" disabled={state === 'loading'}>
          {state === 'loading' ? 'Buscando…' : 'Buscar'}
        </button>
      </form>
      {state === 'error' && (
        <div className="notice">
          {msg}
          {!key && (
            <button className="btn btn--sm" onClick={() => openPanel('ajustes')}>
              Abrir ajustes
            </button>
          )}
        </div>
      )}
      {results.length > 0 ? (
        <>
          <div className="row row--between">
            <span className="muted">{results.length} resultados</span>
            <button className="btn btn--sm" onClick={() => play(results, 0)}>
              ▶ Reproducir todo
            </button>
          </div>
          <ul className="tracks">
            {results.map((t, i) => (
              <TrackRow key={t.videoId + i} t={t} onPlay={() => play(results, i)}>
                <AddToPlaylist t={t} />
              </TrackRow>
            ))}
          </ul>
        </>
      ) : (
        state === 'idle' && (
          <Empty icon="🎧" title="¿Qué suena hoy?">
            Busca por nombre (con tu clave de YouTube) o pega el enlace de un video. Las búsquedas se guardan 24 horas para cuidar tu cuota diaria.
          </Empty>
        )
      )}
    </div>
  )
}

function Playlists(): React.JSX.Element {
  const m = useMusic()
  const play = usePlayer((s) => s.playYouTube)
  const cur = usePlayer((s) => (s.source === 'youtube' ? s.queue[s.index]?.videoId : null))
  const [sel, setSel] = useState(m.playlists[0]?.id ?? '')
  const [link, setLink] = useState('')
  const pl = m.playlists.find((p) => p.id === sel) ?? m.playlists[0]
  const drag = useRef<number | null>(null)

  const addLink = async (): Promise<void> => {
    const id = parseVideoId(link)
    if (!id || !pl) return
    m.addToPlaylist(pl.id, await videoInfo(id))
    setLink('')
  }

  return (
    <div className="split">
      <aside className="split__side">
        <ul className="list">
          {m.playlists.map((p) => (
            <li key={p.id}>
              <button className={`list__item ${pl?.id === p.id ? 'is-active' : ''}`} onClick={() => setSel(p.id)}>
                <span>📀 {p.name}</span>
                <span className="muted">{p.items.length}</span>
              </button>
            </li>
          ))}
        </ul>
        <button className="btn btn--sm btn--block" onClick={() => setSel(m.addPlaylist('Nueva lista'))}>
          + Nueva lista
        </button>
      </aside>
      <section className="split__main stack">
        {pl ? (
          <>
            <div className="row row--between">
              <InlineEdit className="h3" value={pl.name} onSave={(v) => m.renamePlaylist(pl.id, v)} />
              <div className="row">
                <button className="btn btn--primary btn--sm" disabled={!pl.items.length} onClick={() => play(pl.items, 0)}>
                  ▶ Reproducir
                </button>
                <button
                  className="btn btn--sm"
                  disabled={!pl.items.length}
                  onClick={() => {
                    usePlayer.getState().set({ shuffle: true })
                    play(pl.items, Math.floor(Math.random() * pl.items.length))
                  }}
                >
                  🔀
                </button>
                {pl.id !== 'fav' && <ConfirmButton onConfirm={() => m.removePlaylist(pl.id)}>Borrar lista</ConfirmButton>}
              </div>
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                void addLink()
              }}
            >
              <input className="input grow" placeholder="Pega un enlace de YouTube para agregarlo" value={link} onChange={(e) => setLink(e.target.value)} />
              <button className="btn" disabled={!parseVideoId(link)}>
                Agregar
              </button>
            </form>
            {pl.items.length ? (
              <ul className="tracks">
                {pl.items.map((t, i) => (
                  <TrackRow
                    key={t.videoId}
                    t={t}
                    active={cur === t.videoId}
                    onPlay={() => play(pl.items, i)}
                    liProps={{
                      draggable: true,
                      onDragStart: () => (drag.current = i),
                      onDragOver: (e) => e.preventDefault(),
                      onDrop: () => {
                        if (drag.current !== null && drag.current !== i) m.moveInPlaylist(pl.id, drag.current, i)
                        drag.current = null
                      }
                    }}
                  >
                    <span className="drag-handle" title="Arrastra para ordenar">
                      ⋮⋮
                    </span>
                    <button className="icon-btn" title="Quitar" onClick={() => m.removeFromPlaylist(pl.id, i)}>
                      ✕
                    </button>
                  </TrackRow>
                ))}
              </ul>
            ) : (
              <Empty icon="📀" title="Lista vacía">
                Agrega canciones desde la búsqueda o pegando un enlace.
              </Empty>
            )}
          </>
        ) : null}
      </section>
    </div>
  )
}

function Radios(): React.JSX.Element {
  const radios = useMusic((s) => s.radios)
  const addRadio = useMusic((s) => s.addRadio)
  const removeRadio = useMusic((s) => s.removeRadio)
  const play = usePlayer((s) => s.playYouTube)
  const cur = usePlayer((s) => (s.live ? s.queue[0]?.videoId : null))
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const asTrack = (r: { name: string; videoId: string }): Track => ({ videoId: r.videoId, title: r.name, channel: 'Radio en vivo', thumb: `https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg` })
  return (
    <div className="stack">
      <div className="radio-grid">
        {radios.map((r) => (
          <div key={r.id} className={`radio ${cur === r.videoId ? 'is-active' : ''}`}>
            <button className="radio__play" onClick={() => play([asTrack(r)], 0, true)}>
              <img src={`https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg`} alt="" />
              <span className="radio__name">
                {cur === r.videoId ? '🔊 ' : '▶ '}
                {r.name}
              </span>
            </button>
            <ConfirmButton className="icon-btn radio__del" title="Quitar radio" onConfirm={() => removeRadio(r.id)}>
              ✕
            </ConfirmButton>
          </div>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          const id = parseVideoId(link)
          if (!id) return
          addRadio({ name: name.trim() || 'Radio', videoId: id })
          setName('')
          setLink('')
        }}
      >
        <input className="input" placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input grow" placeholder="Enlace de una transmisión en vivo de YouTube" value={link} onChange={(e) => setLink(e.target.value)} />
        <button className="btn" disabled={!parseVideoId(link)}>
          + Radio
        </button>
      </form>
      <p className="muted small">Si una radio deja de funcionar es porque el canal cambió su transmisión: quítala y pega el enlace nuevo.</p>
    </div>
  )
}

function Local(): React.JSX.Element {
  const p = usePlayer()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const load = (files: File[]): void => {
    const audio = files.filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i.test(f.name))
    if (!audio.length) return
    const list = audio.sort((a, b) => a.name.localeCompare(b.name)).map((f) => ({ url: URL.createObjectURL(f), title: f.name.replace(/\.[^.]+$/, '') }))
    p.playLocal([...p.localQueue, ...list], p.localQueue.length)
  }
  return (
    <div className="stack">
      <div
        className={`drop ${over ? 'is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          load(Array.from(e.dataTransfer.files))
        }}
        onClick={() => input.current?.click()}
      >
        <input ref={input} type="file" accept="audio/*" multiple hidden onChange={(e) => load(Array.from(e.target.files ?? []))} />
        <span>💿 Suelta aquí tus canciones (mp3, wav, ogg, flac, m4a) o haz clic para elegirlas</span>
      </div>
      {p.localQueue.length ? (
        <ul className="tracks">
          {p.localQueue.map((t, i) => (
            <li key={t.url} className={`track ${p.source === 'local' && p.localIndex === i ? 'is-active' : ''}`}>
              <button className="track__main" onClick={() => p.playLocal(p.localQueue, i)}>
                <span className="track__disc">💿</span>
                <span className="track__text">
                  <span className="track__title">{t.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Tus archivos se leen directamente desde tu PC y no se suben a ningún lado. La lista se vacía al cerrar la app.</p>
      )}
    </div>
  )
}
