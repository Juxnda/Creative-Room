import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { NOTE_COLORS, useBoard, type Note } from '../../stores/data'
import { uid } from '../../lib/storage'
import { ConfirmButton, Empty, Tabs } from '../../ui/kit'

const SketchEditor = lazy(() => import('./SketchEditor'))

type Tab = 'bocetos' | 'notas'

export function BoardModule(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('bocetos')
  const [open, setOpen] = useState<string | null>(null)
  const sketches = useBoard((s) => s.sketches)
  const current = sketches.find((s) => s.id === open)

  if (current)
    return (
      <Suspense fallback={<div className="loading">Abriendo el lienzo…</div>}>
        <SketchEditor sketch={current} onBack={() => setOpen(null)} />
      </Suspense>
    )

  return (
    <div className="module">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'bocetos', label: 'Bocetos', icon: '✏️' },
          { id: 'notas', label: 'Post-its', icon: '🗒️' }
        ]}
      />
      {tab === 'bocetos' ? <Sketches onOpen={setOpen} /> : <Corkboard />}
    </div>
  )
}

function Sketches({ onOpen }: { onOpen: (id: string) => void }): React.JSX.Element {
  const { sketches, saveSketch, removeSketch } = useBoard()
  const create = (): void => {
    const id = uid()
    saveSketch({ id, name: `Boceto ${sketches.length + 1}`, scene: '', updatedAt: Date.now() })
    onOpen(id)
  }
  return (
    <div className="stack">
      <div className="row row--between">
        <span className="muted">{sketches.length} bocetos · se guardan solos mientras dibujas</span>
        <button className="btn btn--primary" onClick={create}>
          + Nuevo boceto
        </button>
      </div>
      {sketches.length ? (
        <div className="card-grid">
          {sketches.map((s) => (
            <div key={s.id} className="card card--click" onClick={() => onOpen(s.id)}>
              <div className="card__thumb card__thumb--sketch">✏️</div>
              <div className="card__body">
                <input
                  className="inline-edit"
                  defaultValue={s.name}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => e.target.value.trim() && saveSketch({ ...s, name: e.target.value.trim() })}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
                <div className="row row--between">
                  <span className="muted small">{new Date(s.updatedAt).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span>
                  <ConfirmButton onConfirm={() => removeSketch(s.id)}>Borrar</ConfirmButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon="✏️" title="Tu primer boceto te espera">
          Un lienzo infinito con lápiz, formas, flechas y texto a mano alzada. Ideal para pensar con las manos.
        </Empty>
      )}
    </div>
  )
}

function Corkboard(): React.JSX.Element {
  const { notes, addNote, updateNote, removeNote } = useBoard()
  const [filter, setFilter] = useState('')
  const area = useRef<HTMLDivElement>(null)
  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    const list = f ? notes.filter((n) => n.text.toLowerCase().includes(f) || n.tags.some((t) => t.includes(f))) : notes
    return [...list].sort((a, b) => Number(a.pinned) - Number(b.pinned))
  }, [notes, filter])

  return (
    <div className="stack grow">
      <div className="row">
        <button className="btn btn--primary" onClick={() => addNote()}>
          + Post-it
        </button>
        <input className="input grow" placeholder="Buscar en las notas o por #etiqueta" value={filter} onChange={(e) => setFilter(e.target.value.replace(/^#/, ''))} />
        <span className="muted small">Ctrl+Shift+N crea una nota desde cualquier lugar</span>
      </div>
      <div className="cork" ref={area}>
        {shown.map((n) => (
          <PostIt key={n.id} n={n} area={area} onChange={(p) => updateNote(n.id, p)} onRemove={() => removeNote(n.id)} />
        ))}
        {!notes.length && <div className="cork__empty">Haz clic en “+ Post-it” para pegar tu primera nota</div>}
      </div>
    </div>
  )
}

function PostIt({ n, onChange, onRemove, area }: { n: Note; onChange: (p: Partial<Note>) => void; onRemove: () => void; area: React.RefObject<HTMLDivElement | null> }): React.JSX.Element {
  const start = (e: React.PointerEvent, kind: 'move' | 'resize'): void => {
    if (n.pinned && kind === 'move') return
    e.preventDefault()
    const sx = e.clientX
    const sy = e.clientY
    const o = { x: n.x, y: n.y, w: n.w, h: n.h }
    const bounds = area.current?.getBoundingClientRect()
    const move = (ev: PointerEvent): void => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      if (kind === 'move') {
        const maxX = (bounds?.width ?? 2000) - o.w
        const maxY = (bounds?.height ?? 2000) - 40
        onChange({ x: Math.max(0, Math.min(maxX, o.x + dx)), y: Math.max(0, Math.min(maxY, o.y + dy)) })
      } else onChange({ w: Math.max(140, o.w + dx), h: Math.max(110, o.h + dy) })
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <div className={`postit ${n.pinned ? 'is-pinned' : ''}`} style={{ left: n.x, top: n.y, width: n.w, height: n.h, background: n.color }}>
      <div className="postit__bar" onPointerDown={(e) => start(e, 'move')}>
        <span className="postit__pin" title={n.pinned ? 'Desfijar' : 'Fijar'} onPointerDown={(e) => e.stopPropagation()} onClick={() => onChange({ pinned: !n.pinned })}>
          {n.pinned ? '📌' : '📍'}
        </span>
        <span className="postit__colors" onPointerDown={(e) => e.stopPropagation()}>
          {NOTE_COLORS.map((c) => (
            <button key={c} className="postit__color" style={{ background: c }} onClick={() => onChange({ color: c })} aria-label="Color" />
          ))}
        </span>
        <span onPointerDown={(e) => e.stopPropagation()}>
          <ConfirmButton className="postit__del" onConfirm={onRemove}>
            ✕
          </ConfirmButton>
        </span>
      </div>
      <textarea className="postit__text" value={n.text} placeholder="Escribe… usa #etiquetas" onChange={(e) => onChange({ text: e.target.value, tags: tagsOf(e.target.value) })} autoFocus={!n.text} />
      <div className="postit__resize" onPointerDown={(e) => start(e, 'resize')} />
    </div>
  )
}

const tagsOf = (text: string): string[] => text.match(/#[\p{L}\d_-]+/gu)?.map((t) => t.slice(1).toLowerCase()) ?? []
