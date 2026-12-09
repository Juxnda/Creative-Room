import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBoard, useGallery, useLibrary, type Brief, type IdeaSession, type LibImage } from '../../stores/data'
import { extOf, removeImage, saveImage, uid } from '../../lib/storage'
import { dayKey, fmtClock, hashString, pick, seeded } from '../../lib/time'
import { extractPalette, HARMONIES, inkOn, randomPalette, type Harmony } from '../../lib/color'
import { chime } from '../../lib/audio'
import { toast } from '../../stores/useRoom'
import { ConfirmButton, copyText, Empty, ImageDrop, InlineEdit, Lightbox, Tabs } from '../../ui/kit'
import { BRIEF_BANK, BRIEF_FIELDS, LEVELS, RANDOM_WORDS, SCAMPER, WHAT_IFS, type BriefField } from './banks'

type Tab = 'ideas' | 'briefs' | 'colecciones' | 'paletas'

export function LibraryModule(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('ideas')
  return (
    <div className="module">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'ideas', label: 'Lluvia de ideas', icon: '💡' },
          { id: 'briefs', label: 'Briefs', icon: '📋' },
          { id: 'colecciones', label: 'Colecciones', icon: '🖼️' },
          { id: 'paletas', label: 'Paletas', icon: '🎨' }
        ]}
      />
      {tab === 'ideas' && <Ideas />}
      {tab === 'briefs' && <Briefs />}
      {tab === 'colecciones' && <Collections />}
      {tab === 'paletas' && <Palettes />}
    </div>
  )
}

// ---------------- lluvia de ideas ----------------

const MODES = [
  { id: 'crazy8', name: 'Crazy 8', icon: '8️⃣', desc: '8 ideas en 8 minutos. Una por minuto, sin pensarlo demasiado.', minutes: 8 },
  { id: 'palabra', name: 'Palabra aleatoria', icon: '🎲', desc: 'Una palabra al azar para conectar con tu tema de formas inesperadas.', minutes: 6 },
  { id: 'scamper', name: 'SCAMPER', icon: '🔧', desc: 'Siete preguntas para transformar algo que ya existe.', minutes: 10 },
  { id: 'ysi', name: '¿Y si…?', icon: '🌀', desc: 'Escenarios absurdos que sacan ideas de lugares raros.', minutes: 8 }
] as const

function promptsFor(mode: string): string[] {
  if (mode === 'crazy8') return Array.from({ length: 8 }, (_, i) => `Idea ${i + 1}`)
  if (mode === 'palabra') {
    const w = pick(RANDOM_WORDS)
    return Array.from({ length: 5 }, (_, i) => (i === 0 ? `¿Qué tiene en común con «${w}»?` : i === 1 ? `¿Cómo se vería si fuera un/a ${w}?` : `Otra conexión con «${w}»`))
  }
  if (mode === 'scamper') return SCAMPER.map((s) => `${s.key} · ${s.name}: ${s.q}`)
  const pool = [...WHAT_IFS]
  return Array.from({ length: 5 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
}

function Ideas(): React.JSX.Element {
  const { ideaSessions, saveSession, removeSession } = useLibrary()
  const [openId, setOpenId] = useState<string | null>(null)
  const [topic, setTopic] = useState('')
  const session = ideaSessions.find((s) => s.id === openId)

  if (session) return <IdeaBoard s={session} onBack={() => setOpenId(null)} onSave={saveSession} />

  const start = (mode: string): void => {
    const prompts = promptsFor(mode)
    const s: IdeaSession = { id: uid(), mode, topic: topic.trim() || 'Sin tema', prompts, ideas: prompts.map(() => ({ id: uid(), text: '', fav: false })), date: Date.now() }
    saveSession(s)
    setOpenId(s.id)
  }
  const favs = ideaSessions.flatMap((s) => s.ideas.filter((i) => i.fav && i.text.trim()).map((i) => ({ ...i, topic: s.topic })))

  return (
    <div className="stack">
      <label className="field">
        <span>¿Sobre qué quieres pensar?</span>
        <input className="input input--lg" placeholder="Ej.: logo para una cafetería, regalo para mamá, nombre de mi proyecto…" value={topic} onChange={(e) => setTopic(e.target.value)} />
      </label>
      <div className="mode-grid">
        {MODES.map((m) => (
          <button key={m.id} className="mode" onClick={() => start(m.id)}>
            <span className="mode__icon">{m.icon}</span>
            <strong>{m.name}</strong>
            <span className="muted small">{m.desc}</span>
            <span className="chip chip--sm">⏱ {m.minutes} min</span>
          </button>
        ))}
      </div>
      {favs.length > 0 && (
        <section>
          <h4 className="h4">⭐ Ideas favoritas</h4>
          <ul className="idea-list">
            {favs.slice(0, 12).map((i) => (
              <li key={i.id}>
                {i.text} <span className="muted small">· {i.topic}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ideaSessions.length > 0 && (
        <section>
          <h4 className="h4">Sesiones anteriores</h4>
          <ul className="list">
            {ideaSessions.map((s) => (
              <li key={s.id} className="list__row">
                <button className="list__item" onClick={() => setOpenId(s.id)}>
                  <span>
                    {MODES.find((m) => m.id === s.mode)?.icon} {s.topic}
                  </span>
                  <span className="muted small">
                    {s.ideas.filter((i) => i.text.trim()).length} ideas · {new Date(s.date).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
                  </span>
                </button>
                <ConfirmButton onConfirm={() => removeSession(s.id)}>✕</ConfirmButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function IdeaBoard({ s, onBack, onSave }: { s: IdeaSession; onBack: () => void; onSave: (s: IdeaSession) => void }): React.JSX.Element {
  const mode = MODES.find((m) => m.id === s.mode)!
  const [left, setLeft] = useState<number | null>(null)
  const addNote = useBoard((b) => b.addNote)
  useEffect(() => {
    if (left === null || left <= 0) return
    const id = setTimeout(() => {
      const n = left - 1000
      setLeft(n)
      if (n <= 0) {
        chime('end')
        toast('¡Tiempo!', 'Revisa tus ideas y marca tus favoritas con ⭐', '💡')
      } else if (s.mode === 'crazy8' && n % 60000 === 0) chime('start')
    }, 1000)
    return () => clearTimeout(id)
  }, [left, s.mode])
  const current = s.mode === 'crazy8' && left !== null && left > 0 ? Math.min(7, Math.floor((mode.minutes * 60000 - left) / 60000)) : -1
  const update = (i: number, text: string): void => onSave({ ...s, ideas: s.ideas.map((x, k) => (k === i ? { ...x, text } : x)) })

  return (
    <div className="stack">
      <div className="row row--between">
        <button className="btn btn--sm" onClick={onBack}>
          ← Volver
        </button>
        <div className="row">
          <strong>
            {mode.icon} {s.topic}
          </strong>
        </div>
        <div className="row">
          {left === null ? (
            <button className="btn btn--primary btn--sm" onClick={() => setLeft(mode.minutes * 60000)}>
              ⏱ Iniciar {mode.minutes} min
            </button>
          ) : (
            <span className={`timer-pill ${left <= 0 ? 'is-done' : ''}`}>{left > 0 ? fmtClock(left) : '¡Tiempo!'}</span>
          )}
          <button
            className="btn btn--sm"
            onClick={() => onSave({ ...s, prompts: [...s.prompts, 'Idea extra'], ideas: [...s.ideas, { id: uid(), text: '', fav: false }] })}
          >
            + Idea
          </button>
        </div>
      </div>
      <div className={`idea-grid idea-grid--${s.mode}`}>
        {s.ideas.map((idea, i) => (
          <div key={idea.id} className={`idea ${current === i ? 'is-current' : ''} ${idea.fav ? 'is-fav' : ''}`}>
            <div className="idea__prompt">{s.prompts[i]}</div>
            <textarea className="idea__text" value={idea.text} placeholder="Escribe sin filtro…" onChange={(e) => update(i, e.target.value)} />
            <div className="idea__actions">
              <button className="icon-btn" title="Favorita" onClick={() => onSave({ ...s, ideas: s.ideas.map((x, k) => (k === i ? { ...x, fav: !x.fav } : x)) })}>
                {idea.fav ? '⭐' : '☆'}
              </button>
              <button
                className="icon-btn"
                title="Pasar al tablero como post-it"
                disabled={!idea.text.trim()}
                onClick={() => {
                  addNote({ text: `${idea.text}\n#${s.topic.toLowerCase().replace(/\s+/g, '-').slice(0, 20)}` })
                  toast('Idea pegada en el tablero', idea.text.slice(0, 60), '🗒️')
                }}
              >
                🗒️
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------- briefs ----------------

function rollBrief(level: Brief['level'], rnd: () => number = Math.random, keep: Record<string, string> = {}, locked: Set<string> = new Set()): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of LEVELS[level].fields) out[f] = locked.has(f) && keep[f] ? keep[f] : pick(BRIEF_BANK[f], rnd)
  return out
}

function briefText(fields: Record<string, string>, level: Brief['level']): string {
  const lines = BRIEF_FIELDS.filter((f) => fields[f.id]).map((f) => `${f.label}: ${fields[f.id]}`)
  return `Brief (${LEVELS[level].label}, ${LEVELS[level].time})\n${lines.join('\n')}`
}

const STATUS: Brief['status'][] = ['pendiente', 'en curso', 'terminado']

function Briefs(): React.JSX.Element {
  const { briefs, saveBrief, removeBrief } = useLibrary()
  const [level, setLevel] = useState<Brief['level']>('normal')
  const [fields, setFields] = useState<Record<string, string>>(() => rollBrief('normal'))
  const [locked, setLocked] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'nuevo' | 'mios'>('nuevo')

  const reroll = (one?: BriefField): void => {
    if (one) return setFields({ ...fields, [one]: pick(BRIEF_BANK[one]) })
    setFields(rollBrief(level, Math.random, fields, locked))
  }
  const daily = (): void => {
    setLevel('reto')
    setLocked(new Set())
    setFields(rollBrief('reto', seeded(hashString('brief-' + dayKey()))))
  }
  const changeLevel = (l: Brief['level']): void => {
    setLevel(l)
    setFields(rollBrief(l, Math.random, fields, locked))
  }
  const save = (): void => {
    saveBrief({ id: uid(), fields, level, status: 'pendiente', notes: '', createdAt: Date.now() })
    toast('Brief guardado', 'Lo encuentras en «Mis briefs»', '📋')
  }

  return (
    <div className="stack">
      <div className="row row--between">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { id: 'nuevo', label: 'Generar' },
            { id: 'mios', label: `Mis briefs (${briefs.length})` }
          ]}
        />
      </div>
      {view === 'nuevo' ? (
        <>
          <div className="row wrap">
            {(Object.keys(LEVELS) as Brief['level'][]).map((l) => (
              <button key={l} className={`chip ${level === l ? 'is-active' : ''}`} onClick={() => changeLevel(l)}>
                {LEVELS[l].label} · {LEVELS[l].time}
              </button>
            ))}
            <button className="chip" onClick={daily}>
              📅 Brief del día
            </button>
          </div>
          <div className="brief">
            {BRIEF_FIELDS.filter((f) => fields[f.id]).map((f) => (
              <div key={f.id} className={`brief__row ${locked.has(f.id) ? 'is-locked' : ''}`}>
                <span className="brief__label">{f.label}</span>
                <span className="brief__value">{fields[f.id]}</span>
                <span className="brief__actions">
                  <button
                    className="icon-btn"
                    title={locked.has(f.id) ? 'Desbloquear' : 'Bloquear: se mantiene al generar'}
                    onClick={() => {
                      const n = new Set(locked)
                      if (n.has(f.id)) n.delete(f.id)
                      else n.add(f.id)
                      setLocked(n)
                    }}
                  >
                    {locked.has(f.id) ? '🔒' : '🔓'}
                  </button>
                  <button className="icon-btn" title="Cambiar solo este" onClick={() => reroll(f.id)} disabled={locked.has(f.id)}>
                    🎲
                  </button>
                </span>
              </div>
            ))}
          </div>
          <div className="row">
            <button className="btn btn--primary btn--lg" onClick={() => reroll()}>
              🎲 Generar otro
            </button>
            <button className="btn" onClick={save}>
              Guardar brief
            </button>
            <button className="btn btn--ghost" onClick={() => void copyText(briefText(fields, level)).then(() => toast('Brief copiado'))}>
              Copiar texto
            </button>
          </div>
        </>
      ) : briefs.length ? (
        <div className="stack">
          {briefs.map((b) => (
            <BriefCard key={b.id} b={b} onChange={saveBrief} onRemove={() => removeBrief(b.id)} />
          ))}
        </div>
      ) : (
        <Empty icon="📋" title="Aún no guardas briefs">
          Genera uno, guárdalo y cuando lo termines adjunta tu resultado: irá directo a la galería.
        </Empty>
      )}
    </div>
  )
}

function BriefCard({ b, onChange, onRemove }: { b: Brief; onChange: (b: Brief) => void; onRemove: () => void }): React.JSX.Element {
  const addToGallery = useGallery((g) => g.add)
  const attach = async (files: File[]): Promise<void> => {
    const f = files[0]
    if (!f) return
    const url = await saveImage(f, extOf(f))
    onChange({ ...b, result: url, status: 'terminado' })
    addToGallery({ url, title: b.fields.entregable ? `${b.fields.entregable} para ${b.fields.cliente}` : 'Resultado de brief', description: briefText(b.fields, b.level), date: Date.now(), source: 'brief' })
    toast('¡Brief terminado!', 'El resultado ya está en la galería', '🏁')
  }
  return (
    <div className={`card brief-card brief-card--${b.status.replace(' ', '-')}`}>
      <div className="row row--between">
        <span className="chip chip--sm">
          {LEVELS[b.level].label} · {new Date(b.createdAt).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
        </span>
        <div className="row">
          <select className="select select--sm" value={b.status} onChange={(e) => onChange({ ...b, status: e.target.value as Brief['status'] })}>
            {STATUS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <ConfirmButton onConfirm={onRemove}>✕</ConfirmButton>
        </div>
      </div>
      <dl className="brief-card__fields">
        {BRIEF_FIELDS.filter((f) => b.fields[f.id]).map((f) => (
          <div key={f.id}>
            <dt>{f.label}</dt>
            <dd>{b.fields[f.id]}</dd>
          </div>
        ))}
      </dl>
      <textarea className="input" rows={2} placeholder="Notas, referencias, avances…" value={b.notes} onChange={(e) => onChange({ ...b, notes: e.target.value })} />
      {b.result ? (
        <img className="brief-card__result" src={b.result} alt="Resultado" />
      ) : (
        <ImageDrop onFiles={(f) => void attach(f)} className="drop--sm">
          <span>🏁 Adjunta tu resultado (imagen) para terminarlo</span>
        </ImageDrop>
      )}
    </div>
  )
}

// ---------------- colecciones ----------------

function Collections(): React.JSX.Element {
  const lib = useLibrary()
  const [sel, setSel] = useState<string>('all')
  const [view, setView] = useState<LibImage | null>(null)
  const [busy, setBusy] = useState(0)
  const images = sel === 'all' ? lib.images : lib.images.filter((i) => i.collectionId === sel)

  const add = useCallback(
    async (files: File[]) => {
      const target = sel === 'all' ? 'general' : sel
      setBusy((b) => b + files.length)
      for (const f of files) {
        try {
          const url = await saveImage(f, extOf(f))
          const palette = await extractPalette(url, 6).catch(() => [])
          useLibrary.getState().addImage({ id: uid(), url, collectionId: target, palette, createdAt: Date.now() })
        } finally {
          setBusy((b) => b - 1)
        }
      }
    },
    [sel]
  )

  const del = async (img: LibImage): Promise<void> => {
    lib.removeImage(img.id)
    setView(null)
    const stillUsed = useGallery.getState().items.some((g) => g.url === img.url)
    if (!stillUsed) await removeImage(img.url)
  }

  return (
    <div className="split">
      <aside className="split__side">
        <ul className="list">
          <li>
            <button className={`list__item ${sel === 'all' ? 'is-active' : ''}`} onClick={() => setSel('all')}>
              <span>🗂️ Todas</span>
              <span className="muted">{lib.images.length}</span>
            </button>
          </li>
          {lib.collections.map((c) => (
            <li key={c.id}>
              <button className={`list__item ${sel === c.id ? 'is-active' : ''}`} onClick={() => setSel(c.id)}>
                <span>📁 {c.name}</span>
                <span className="muted">{lib.images.filter((i) => i.collectionId === c.id).length}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          className="btn btn--sm btn--block"
          onClick={() => {
            const name = `Colección ${lib.collections.length + 1}`
            setSel(lib.addCollection(name))
          }}
        >
          + Colección
        </button>
        {sel !== 'all' && sel !== 'general' && (
          <ConfirmButton className="btn btn--ghost btn--sm btn--block" onConfirm={() => (lib.removeCollection(sel), setSel('all'))}>
            Borrar colección
          </ConfirmButton>
        )}
      </aside>
      <section className="split__main stack">
        {sel !== 'all' && (
          <InlineEdit className="h3" value={lib.collections.find((c) => c.id === sel)?.name ?? ''} onSave={(v) => useLibrary.setState((s) => ({ collections: s.collections.map((c) => (c.id === sel ? { ...c, name: v } : c)) }))} />
        )}
        <ImageDrop paste onFiles={(f) => void add(f)}>
          <span>{busy > 0 ? `Guardando ${busy}…` : '🖼️ Suelta referencias aquí, pégalas con Ctrl+V o haz clic para elegir'}</span>
        </ImageDrop>
        {images.length ? (
          <div className="masonry">
            {images.map((img) => (
              <button key={img.id} className="masonry__item" onClick={() => setView(img)}>
                <img src={img.url} alt="" loading="lazy" />
                {img.palette.length > 0 && (
                  <span className="masonry__pal">
                    {img.palette.slice(0, 5).map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : (
          <Empty icon="🖼️" title="Sin referencias todavía">
            Guarda aquí lo que te inspira. Se copian a tu PC, así que no dependes de ninguna página.
          </Empty>
        )}
      </section>
      {view && (
        <Lightbox src={view.url} onClose={() => setView(null)}>
          <div className="row wrap">
            {view.palette.map((c) => (
              <button key={c} className="swatch" style={{ background: c, color: inkOn(c) }} onClick={() => void copyText(c).then(() => toast('Color copiado', c))}>
                {c}
              </button>
            ))}
          </div>
          <div className="row wrap">
            <button
              className="btn btn--sm"
              disabled={!view.palette.length}
              onClick={() => {
                lib.savePalette({ id: uid(), name: 'De una referencia', colors: view.palette })
                toast('Paleta guardada', 'La encuentras en Paletas', '🎨')
              }}
            >
              Guardar paleta
            </button>
            <select className="select select--sm" value={view.collectionId} onChange={(e) => (useLibrary.setState((s) => ({ images: s.images.map((i) => (i.id === view.id ? { ...i, collectionId: e.target.value } : i)) })), setView({ ...view, collectionId: e.target.value }))}>
              {lib.collections.map((c) => (
                <option key={c.id} value={c.id}>
                  📁 {c.name}
                </option>
              ))}
            </select>
            <ConfirmButton className="btn btn--sm" onConfirm={() => void del(view)}>
              Borrar imagen
            </ConfirmButton>
          </div>
        </Lightbox>
      )}
    </div>
  )
}

// ---------------- paletas ----------------

function Palettes(): React.JSX.Element {
  const { palettes, savePalette, removePalette } = useLibrary()
  const [harmony, setHarmony] = useState<Harmony>('análoga')
  const [colors, setColors] = useState<string[]>(() => randomPalette('análoga'))
  const [locked, setLocked] = useState<boolean[]>([false, false, false, false, false])
  const [name, setName] = useState('')

  const gen = useCallback(
    (h: Harmony = harmony) => {
      const fresh = randomPalette(h)
      setColors((cur) => fresh.map((c, i) => (locked[i] && cur[i] ? cur[i] : c)))
    },
    [harmony, locked]
  )

  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('input, textarea, select, button')) {
        e.preventDefault()
        gen()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [gen])

  const fromImage = async (files: File[]): Promise<void> => {
    const f = files[0]
    if (!f) return
    const url = URL.createObjectURL(f)
    const p = await extractPalette(url, 5)
    URL.revokeObjectURL(url)
    setColors(p)
    setLocked([false, false, false, false, false])
  }

  const css = useMemo(() => colors.map((c, i) => `--color-${i + 1}: ${c};`).join('\n'), [colors])

  return (
    <div className="stack">
      <div className="row wrap">
        {HARMONIES.map((h) => (
          <button
            key={h}
            className={`chip ${harmony === h ? 'is-active' : ''}`}
            onClick={() => {
              setHarmony(h)
              gen(h)
            }}
          >
            {h}
          </button>
        ))}
      </div>
      <div className="palette-big">
        {colors.map((c, i) => (
          <div key={i} className="palette-big__col" style={{ background: c, color: inkOn(c) }}>
            <button className="palette-big__lock" onClick={() => setLocked(locked.map((l, k) => (k === i ? !l : l)))} title="Bloquear color">
              {locked[i] ? '🔒' : '🔓'}
            </button>
            <input type="color" value={c} onChange={(e) => setColors(colors.map((x, k) => (k === i ? e.target.value : x)))} title="Ajustar" />
            <button className="palette-big__hex" onClick={() => void copyText(c).then(() => toast('Color copiado', c))}>
              {c.toUpperCase()}
            </button>
          </div>
        ))}
      </div>
      <div className="row wrap">
        <button className="btn btn--primary btn--lg" onClick={() => gen()}>
          🎲 Generar <span className="muted small">(barra espaciadora)</span>
        </button>
        <ImageDrop onFiles={(f) => void fromImage(f)} className="drop--inline">
          <span>📷 Sacar de una imagen</span>
        </ImageDrop>
        <input className="input" placeholder="Nombre de la paleta" value={name} onChange={(e) => setName(e.target.value)} />
        <button
          className="btn"
          onClick={() => {
            savePalette({ id: uid(), name: name.trim() || `Paleta ${palettes.length + 1}`, colors })
            setName('')
            toast('Paleta guardada', undefined, '🎨')
          }}
        >
          Guardar
        </button>
        <button className="btn btn--ghost" onClick={() => void copyText(css).then(() => toast('Variables CSS copiadas'))}>
          Copiar CSS
        </button>
      </div>
      {palettes.length > 0 && (
        <div className="pal-list">
          {palettes.map((p) => (
            <div key={p.id} className="pal">
              <button className="pal__colors" onClick={() => setColors([...p.colors].slice(0, 6))} title="Abrir en el generador">
                {p.colors.map((c, i) => (
                  <i key={i} style={{ background: c }} />
                ))}
              </button>
              <div className="row row--between">
                <InlineEdit value={p.name} onSave={(v) => savePalette({ ...p, name: v })} />
                <ConfirmButton onConfirm={() => removePalette(p.id)}>✕</ConfirmButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
