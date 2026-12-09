import { useEffect } from 'react'
import { useRest, useTasks } from '../../stores/data'
import { useRoom } from '../../stores/useRoom'
import { fmtClock } from '../../lib/time'
import { complete, pause, PHASE_LABEL, resume, startPhase, useRemaining } from '../rest/pomodoro'

/** Modo enfoque: solo tu tarea y el reloj, sobre la habitación en penumbra. */
export function FocusOverlay(): React.JSX.Element | null {
  const on = useRoom((s) => s.focusMode)
  const setFocus = useRoom((s) => s.setFocusMode)
  const task = useTasks((s) => s.tasks.find((t) => t.id === s.currentId))
  const update = useTasks((s) => s.update)
  const r = useRest()
  const left = useRemaining()

  useEffect(() => {
    if (!on) return
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        setFocus(false)
      }
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [on, setFocus])

  if (!on) return null
  return (
    <div className="focus">
      <p className="focus__phase">{PHASE_LABEL[r.phase]}</p>
      <h1 className="focus__task">{task?.title ?? 'Enfócate en una sola cosa'}</h1>
      <div className="focus__time">{fmtClock(left)}</div>
      <div className="row row--center">
        {r.phase === 'idle' ? (
          <button className="btn btn--primary btn--lg" onClick={() => startPhase('work')}>
            ▶ Empezar
          </button>
        ) : r.pausedLeft === null ? (
          <button className="btn btn--lg" onClick={pause}>
            ⏸ Pausar
          </button>
        ) : (
          <button className="btn btn--primary btn--lg" onClick={resume}>
            ▶ Seguir
          </button>
        )}
        {task && (
          <button
            className="btn btn--lg"
            onClick={() => {
              update(task.id, { column: 'done' })
              useTasks.getState().setCurrent(null)
              if (useRest.getState().phase === 'work') complete(true)
              setFocus(false)
            }}
          >
            ✓ Tarea terminada
          </button>
        )}
        <button className="btn btn--ghost btn--lg" onClick={() => setFocus(false)}>
          Salir (Esc)
        </button>
      </div>
    </div>
  )
}
