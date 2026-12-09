import { useRef, useState } from 'react'
import { DotsSixVertical, MagnifyingGlass, Play, Plus, Shuffle, Trash, VinylRecord, X } from '@phosphor-icons/react'
import { useMusic, useSettings, type Track } from '../../stores/data'
import { useRoom } from '../../stores/useRoom'
import { ConfirmButton, InlineEdit } from '../../ui/kit'
import { parseVideoId, searchYouTube, usePlayer, videoInfo } from './player'
import './vinilos.css'

// Panel de música con forma de funda de disco: cada pestaña es un "lado" del vinilo.
type Tab = 'buscar' | 'listas' | 'radios' | 'local'
const DAY = 24 * 3600 * 1000
const SIDES: { id: Tab; letter: string; label: string }[] = [
  { id: 'buscar', letter: 'A', label: 'YouTube' },
  { id: 'listas', letter: 'B', label: 'Mis listas' },
  { id: 'radios', letter: 'C', label: 'Radios' },
  { id: 'local', letter: 'D', label: 'Mi música' }
]

export function MusicModule(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('buscar')
  const side = SIDES.find((s) => s.id === tab)!
  return (
    <div className="sleeve">
      <div className="sleeve__print" aria-hidden />
      <nav className="sides" role="tablist">
        {SIDES.map((s) => (
          <button key={s.id} role="tab" aria-selected={tab === s.id} className={`side ${tab === s.id ? 'is-active' : ''}`} onClick={() => setTab(s.id)}>
            <span className="side__letter">{s.letter}</span>
            <span className="side__label">{s.label}</span>
          </button>
        ))}
      </nav>
      <div className="sleeve__body" key={tab}>
        {tab === 'buscar' && <Search letter={side.letter} />}
        {tab === 'listas' && <Playlists letter={side.letter} />}
        {tab === 'radios' && <Radios />}
        {tab === 'local' && <Local letter={side.letter} />}
      </div>
    </div>
  )
}

/** El vinilo que asoma por el borde izquierdo de la funda; gira mientras suena algo. */
export function SleeveDisc(): React.JSX.Element {
  const playing = usePlayer((s) => s.playing)
  const thumb = usePlayer((s) => (s.source === 'youtube' ? s.queue[s.index]?.thumb : undefined))
  return (
    <div className="disc-slot" aria-hidden>
      <div className={`disc ${playing ? 'is-spinning' : ''}`}>
        <div className="disc__label" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined} />
      </div>
    </div>
  )
}

function Tracklist({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <ol className="tracklist">{children}</ol>
}

function TrackRow({
  n,
  t,
  onPlay,
  children,
  active,
  liProps
}: {
  n: string
  t: Track
  onPlay: () => void
  children?: React.ReactNode
  active?: boolean
  liProps?: React.LiHTMLAttributes<HTMLLIElement>
}): React.JSX.Element {
  return (
    <li className={`tl ${active ? 'is-active' : ''}`} {...liProps}>
      <button className="tl__main" onClick={onPlay} title="Reproducir">
        <span className="tl__n">{active ? <VinylRecord weight="fill" className="tl__spin" /> : n}</span>
        <img className="tl__cover" src={t.thumb} alt="" loading="lazy" />
        <span className="tl__text">
          <span className="tl__title">{t.title}</span>
          <span className="tl__sub">{t.channel || 'YouTube'}</span>
        </span>
      </button>
      <span className="tl__actions">{children}</span>
    </li>
  )
}

function AddToPlaylist({ t }: { t: Track }): React.JSX.Element {
  const playlists = useMusic((s) => s.playlists)
  const add = useMusic((s) => s.addToPlaylist)
  const [done, setDone] = useState(false)
  return (
    <label className={`tl__add ${done ? 'is-done' : ''}`} title="Agregar a una lista">
      <Plus weight="bold" />
      <select
        value=""
        onChange={(e) => {
          if (!e.target.value) return
          add(e.target.value, t)
          setDone(true)
          setTimeout(() => setDone(false), 1400)
        }}
      >
        <option value="">Agregar a…</option>
        {playlists.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function Search({ letter }: { letter: string }): React.JSX.Element {
  const key = useSettings((s) => s.youtubeKey)
  const cache = useMusic((s) => s.searchCache)
  const cacheSearch = useMusic((s) => s.cacheSearch)
  const play = usePlayer((s) => s.playYouTube)
  const cur = usePlayer((s) => (s.source === 'youtube' ? s.queue[s.index]?.videoId : null))
  const openPanel = useRoom((s) => s.open)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [msg, setMsg] = useState('')

  const run = async (): Promise<void> => {
    const text = q.trim()
    if (!text) return
    const id = parseVideoId(text)
    if (id) {
      setState('loading')
      setResults([await videoInfo(id)])
      setState('idle')
      return
    }
    if (!key) {
      setState('error')
      setMsg('Para buscar por nombre necesitas tu clave gratuita de YouTube. Mientras tanto, pega el enlace de cualquier video.')
      return
    }
    const k = text.toLowerCase()
    const hit = cache[k]
    if (hit && Date.now() - hit.t < DAY) return setResults(hit.results)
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
    <>
      <form
        className="dymo"
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <MagnifyingGlass weight="bold" className="dymo__icon" />
        <input className="dymo__input" placeholder="Busca o pega un enlace" value={q} onChange={(e) => setQ(e.target.value)} autoFocus spellCheck={false} />
        <button className="sticker" disabled={state === 'loading'}>
          {state === 'loading' ? '…' : 'Buscar'}
        </button>
      </form>
      {state === 'error' && (
        <div className="liner-note">
          <p>{msg}</p>
          {!key && (
            <button className="liner-note__link" onClick={() => openPanel('ajustes')}>
              Configurar la clave →
            </button>
          )}
        </div>
      )}
      {results.length > 0 ? (
        <>
          <div className="side-head">
            <span>
              Lado {letter} · {results.length} {results.length === 1 ? 'pista' : 'pistas'}
            </span>
            <button className="ink-btn" onClick={() => play(results, 0)}>
              <Play weight="fill" /> Todo
            </button>
          </div>
          <Tracklist>
            {results.map((t, i) => (
              <TrackRow key={t.videoId + i} n={`${letter}${i + 1}`} t={t} active={cur === t.videoId} onPlay={() => play(results, i)}>
                <AddToPlaylist t={t} />
              </TrackRow>
            ))}
          </Tracklist>
        </>
      ) : (
        state === 'idle' && (
          <div className="liner-note liner-note--empty">
            <h3>¿Qué suena hoy?</h3>
            <p>Pega el enlace de un video o, con tu clave de YouTube, busca por nombre. Las búsquedas se recuerdan 24 horas para cuidar tu cuota.</p>
          </div>
        )
      )}
    </>
  )
}

const SPINE_COLORS = ['#ff7a3d', '#f3ead7', '#4f7bff', '#ffcf4a', '#e8577c', '#5fc9a6']

function Playlists({ letter }: { letter: string }): React.JSX.Element {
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
    <div className="crate-layout">
      <aside className="crate">
        {m.playlists.map((p, i) => (
          <button
            key={p.id}
            className={`spine ${pl?.id === p.id ? 'is-active' : ''}`}
            style={{ '--spine': SPINE_COLORS[i % SPINE_COLORS.length] } as React.CSSProperties}
            onClick={() => setSel(p.id)}
          >
            <span className="spine__name">{p.name}</span>
            <span className="spine__count">{String(p.items.length).padStart(2, '0')}</span>
          </button>
        ))}
        <button className="spine spine--new" onClick={() => setSel(m.addPlaylist('Nueva lista'))}>
          <Plus weight="bold" /> Nueva lista
        </button>
      </aside>
      {pl && (
        <section className="crate-layout__main">
          <div className="side-head side-head--title">
            <InlineEdit className="record-title" value={pl.name} onSave={(v) => m.renamePlaylist(pl.id, v)} />
            <div className="row">
              <button className="ink-btn ink-btn--solid" disabled={!pl.items.length} onClick={() => play(pl.items, 0)}>
                <Play weight="fill" /> Reproducir
              </button>
              <button
                className="ink-btn"
                title="Aleatorio"
                disabled={!pl.items.length}
                onClick={() => {
                  usePlayer.getState().set({ shuffle: true })
                  play(pl.items, Math.floor(Math.random() * pl.items.length))
                }}
              >
                <Shuffle weight="bold" />
              </button>
              {pl.id !== 'fav' && (
                <ConfirmButton className="ink-btn" title="Borrar lista" onConfirm={() => m.removePlaylist(pl.id)}>
                  <Trash weight="bold" />
                </ConfirmButton>
              )}
            </div>
          </div>
          <form
            className="dymo dymo--small"
            onSubmit={(e) => {
              e.preventDefault()
              void addLink()
            }}
          >
            <Plus weight="bold" className="dymo__icon" />
            <input className="dymo__input" placeholder="Pega un enlace para agregarlo" value={link} onChange={(e) => setLink(e.target.value)} spellCheck={false} />
            <button className="sticker sticker--small" disabled={!parseVideoId(link)}>
              Agregar
            </button>
          </form>
          {pl.items.length ? (
            <Tracklist>
              {pl.items.map((t, i) => (
                <TrackRow
                  key={t.videoId}
                  n={`${letter}${i + 1}`}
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
                  <span className="tl__grip" title="Arrastra para ordenar">
                    <DotsSixVertical weight="bold" />
                  </span>
                  <button className="tl__icon" title="Quitar" onClick={() => m.removeFromPlaylist(pl.id, i)}>
                    <X weight="bold" />
                  </button>
                </TrackRow>
              ))}
            </Tracklist>
          ) : (
            <div className="liner-note liner-note--empty">
              <h3>Lista vacía</h3>
              <p>Agrega canciones desde el lado A o pegando un enlace arriba.</p>
            </div>
          )}
        </section>
      )}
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
  const thumb = (id: string): string => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
  return (
    <>
      <div className="singles">
        {radios.map((r) => (
          <div key={r.id} className={`single ${cur === r.videoId ? 'is-on' : ''}`}>
            <button className="single__sleeve" onClick={() => play([{ videoId: r.videoId, title: r.name, channel: 'Radio en vivo', thumb: thumb(r.videoId) }], 0, true)}>
              <span className="single__disc" aria-hidden />
              <img src={thumb(r.videoId)} alt="" />
              {cur === r.videoId && <span className="stamp">En el aire</span>}
            </button>
            <div className="single__meta">
              <span className="single__name">{r.name}</span>
              <ConfirmButton className="tl__icon" title="Quitar radio" onConfirm={() => removeRadio(r.id)}>
                <X weight="bold" />
              </ConfirmButton>
            </div>
          </div>
        ))}
      </div>
      <form
        className="dymo dymo--small"
        onSubmit={(e) => {
          e.preventDefault()
          const id = parseVideoId(link)
          if (!id) return
          addRadio({ name: name.trim() || 'Radio', videoId: id })
          setName('')
          setLink('')
        }}
      >
        <input className="dymo__input dymo__input--name" placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} />
        <input className="dymo__input" placeholder="Enlace de una transmisión en vivo" value={link} onChange={(e) => setLink(e.target.value)} spellCheck={false} />
        <button className="sticker sticker--small" disabled={!parseVideoId(link)}>
          + Radio
        </button>
      </form>
      <p className="fineprint">Si una radio se apaga, el canal cambió su transmisión: quítala y pega el enlace nuevo.</p>
    </>
  )
}

function Local({ letter }: { letter: string }): React.JSX.Element {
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
    <>
      <div
        className={`record-drop ${over ? 'is-over' : ''}`}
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
        <span className="record-drop__disc" aria-hidden />
        <span>
          <strong>Mete tus discos aquí</strong>
          <br />
          mp3, wav, ogg, flac o m4a desde tu PC
        </span>
      </div>
      {p.localQueue.length ? (
        <ol className="tracklist">
          {p.localQueue.map((t, i) => {
            const active = p.source === 'local' && p.localIndex === i
            return (
              <li key={t.url} className={`tl ${active ? 'is-active' : ''}`}>
                <button className="tl__main" onClick={() => p.playLocal(p.localQueue, i)}>
                  <span className="tl__n">{active ? <VinylRecord weight="fill" className="tl__spin" /> : `${letter}${i + 1}`}</span>
                  <span className="tl__text">
                    <span className="tl__title">{t.title}</span>
                    <span className="tl__sub">Archivo local</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="fineprint">Tus archivos se leen directo de tu PC y no se suben a ningún lado. La lista se vacía al cerrar la app.</p>
      )}
    </>
  )
}
