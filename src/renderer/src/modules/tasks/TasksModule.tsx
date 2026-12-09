import { useMemo, useState } from 'react'
import { useRest, useTasks, type Column, type Task } from '../../stores/data'
import { useRoom } from '../../stores/useRoom'
import { dayKey } from '../../lib/time'
import { ConfirmButton, InlineEdit } from '../../ui/kit'
import { startPhase } from '../rest/pomodoro'

const COLUMNS: { id: Column; label: string; icon: string }[] = [
  { id: 'todo', label: 'Por hacer', icon: '📝' },
  { id: 'doing', label: 'Haciendo', icon: '⚙️' },
  { id: 'done', label: 'Hecho', icon: '✅' }
]
const PRIORITY_ICON: Record<Task['priority'], string> = { baja: '🟢', media: '🟡', alta: '🔴' }

export function TasksModule(): React.JSX.Element {
  const t = useTasks()
  const sessions = useRest((s) => s.sessions)
  const setFocus = useRoom((s) => s.setFocusMode)
  const [title, setTitle] = useState('')
  const [project, setProject] = useState('')
  const [filter, setFilter] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const projects = useMemo(() => [...new Set(t.tasks.map((x) => x.project).filter(Boolean))], [t.tasks])
  const minutesBy = useMemo(() => {
    const m: Record<string, number> = {}
    for (const s of sessions) if (s.taskId) m[s.taskId] = (m[s.taskId] ?? 0) + s.minutes
    return m
  }, [sessions])
  const shown = filter ? t.tasks.filter((x) => x.project === filter) : t.tasks
  const today = dayKey()

  const add = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!title.trim()) return
    // «diseñar logo #cliente» → proyecto «cliente»
    const m = title.match(/#([\p{L}\d_-]+)/u)
    t.add({ title: title.replace(/#[\p{L}\d_-]+/u, '').trim() || title, project: m?.[1] ?? project })
    setTitle('')
  }
  const current = t.tasks.find((x) => x.id === t.currentId)

  return (
    <div className="module">
      <div className="row wrap">
        <form className="row grow" onSubmit={add}>
          <input className="input grow" placeholder="Nueva tarea… (usa #proyecto para agruparla)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" list="cr-projects" placeholder="Proyecto" value={project} onChange={(e) => setProject(e.target.value)} style={{ width: 140 }} />
          <datalist id="cr-projects">
            {projects.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <button className="btn btn--primary">Agregar</button>
        </form>
        <button
          className="btn"
          disabled={!current}
          title={current ? 'Pantalla completa con tu tarea y el pomodoro' : 'Elige una tarea actual con 🎯'}
          onClick={() => {
            if (useRest.getState().phase === 'idle') startPhase('work')
            setFocus(true)
          }}
        >
          🎯 Modo enfoque
        </button>
      </div>
      {projects.length > 0 && (
        <div className="row wrap">
          <button className={`chip ${!filter ? 'is-active' : ''}`} onClick={() => setFilter('')}>
            Todos
          </button>
          {projects.map((p) => (
            <button key={p} className={`chip ${filter === p ? 'is-active' : ''}`} onClick={() => setFilter(filter === p ? '' : p)}>
              #{p}
            </button>
          ))}
        </div>
      )}
      {current && (
        <div className="current-task">
          <span>🎯 Tarea actual:</span> <strong>{current.title}</strong>
          <span className="muted small">· aparece en la pantalla del monitor</span>
          <button className="btn btn--ghost btn--sm" onClick={() => t.setCurrent(null)}>
            Quitar
          </button>
        </div>
      )}
      <div className="kanban">
        {COLUMNS.map((col) => {
          const items = shown.filter((x) => x.column === col.id).sort((a, b) => (col.id === 'done' ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : priorityRank(b) - priorityRank(a)))
          return (
            <section
              key={col.id}
              className={`kanban__col ${dragId ? 'is-target' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragId) t.update(dragId, { column: col.id })
                if (dragId && col.id === 'done' && t.currentId === dragId) t.setCurrent(null)
                setDragId(null)
              }}
            >
              <header className="kanban__head">
                {col.icon} {col.label} <span className="muted">{items.length}</span>
              </header>
              <div className="kanban__list">
                {items.map((x) => (
                  <article
                    key={x.id}
                    className={`task ${x.id === t.currentId ? 'is-current' : ''} ${x.due && x.due < today && x.column !== 'done' ? 'is-late' : ''}`}
                    draggable
                    onDragStart={() => setDragId(x.id)}
                    onDragEnd={() => setDragId(null)}
                  >
                    <div className="row row--between">
                      <InlineEdit className="task__title" value={x.title} onSave={(v) => t.update(x.id, { title: v })} />
                      {x.column !== 'done' && (
                        <button className={`icon-btn ${x.id === t.currentId ? 'is-on' : ''}`} title="Marcar como tarea actual" onClick={() => t.setCurrent(x.id === t.currentId ? null : x.id)}>
                          🎯
                        </button>
                      )}
                    </div>
                    <div className="task__meta">
                      <select className="select select--xs" value={x.priority} onChange={(e) => t.update(x.id, { priority: e.target.value as Task['priority'] })} title="Prioridad">
                        {(['baja', 'media', 'alta'] as const).map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_ICON[p]} {p}
                          </option>
                        ))}
                      </select>
                      <input className="input input--xs" type="date" value={x.due ?? ''} onChange={(e) => t.update(x.id, { due: e.target.value || undefined })} title="Fecha límite" />
                      {x.project && <span className="chip chip--xs">#{x.project}</span>}
                      {minutesBy[x.id] ? <span className="muted small">🍅 {minutesBy[x.id]} min</span> : null}
                    </div>
                    <div className="task__actions">
                      {col.id !== 'todo' && (
                        <button className="btn btn--xs" onClick={() => t.update(x.id, { column: col.id === 'done' ? 'doing' : 'todo' })}>
                          ←
                        </button>
                      )}
                      {col.id !== 'done' && (
                        <button
                          className="btn btn--xs"
                          onClick={() => {
                            const next = col.id === 'todo' ? 'doing' : 'done'
                            t.update(x.id, { column: next })
                            if (next === 'done' && t.currentId === x.id) t.setCurrent(null)
                          }}
                        >
                          {col.id === 'todo' ? 'Empezar →' : 'Terminar ✓'}
                        </button>
                      )}
                      <ConfirmButton className="btn btn--xs btn--ghost" onConfirm={() => t.remove(x.id)}>
                        ✕
                      </ConfirmButton>
                    </div>
                  </article>
                ))}
                {!items.length && <div className="kanban__empty">{col.id === 'todo' ? 'Escribe tu primera tarea arriba' : 'Arrastra tareas aquí'}</div>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

const priorityRank = (t: Task): number => ({ baja: 0, media: 1, alta: 2 })[t.priority]
