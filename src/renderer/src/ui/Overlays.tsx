import { useEffect, useRef, useState } from 'react'
import { useBoard, useRest, useTasks } from '../stores/data'
import { useRoom, useToasts, toast } from '../stores/useRoom'
import { fmtClock } from '../lib/time'
import { PHASE_LABEL, usePomodoroTicker, useRemaining } from '../modules/rest/pomodoro'
import { useAlarms } from '../modules/clock/ClockModule'
import { useAutoLamp } from '../modules/lamp/LampModule'
import { useWeatherTicker } from '../modules/weather/weather'
import { useAchievementWatcher } from '../modules/achievements/achievements'

/** Servicios que corren siempre, con o sin panel abierto. */
export function Services(): null {
  usePomodoroTicker()
  useAlarms()
  useAutoLamp()
  useWeatherTicker()
  useAchievementWatcher()
  return null
}

export function Toasts(): React.JSX.Element {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} className="toast" onClick={() => dismiss(t.id)}>
          {t.icon && <span className="toast__icon">{t.icon}</span>}
          <span>
            <strong>{t.title}</strong>
            {t.body && <span className="toast__body">{t.body}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

/** Nota rápida: Ctrl+Shift+N desde cualquier lugar, o Ctrl+Shift+N dentro de la app. */
export function QuickNote(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const off = window.creativeRoom?.onQuickNote?.(() => setOpen(true))
    const k = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'n' && !window.creativeRoom) setOpen(true)
    }
    window.addEventListener('keydown', k)
    return () => {
      off?.()
      window.removeEventListener('keydown', k)
    }
  }, [])
  useEffect(() => {
    if (open) setTimeout(() => ref.current?.focus(), 30)
  }, [open])
  if (!open) return null
  const save = (): void => {
    if (text.trim()) {
      useBoard.getState().addNote({ text: text.trim() })
      toast('Nota pegada en el tablero', text.trim().slice(0, 60), '🗒️')
    }
    setText('')
    setOpen(false)
  }
  return (
    <div className="quick" onClick={() => setOpen(false)}>
      <div className="quick__card" onClick={(e) => e.stopPropagation()}>
        <p className="panel__eyebrow">Nota rápida → tablero</p>
        <textarea
          ref={ref}
          className="quick__text"
          value={text}
          placeholder="Lo que se te ocurrió… (Ctrl+Enter para guardar)"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.ctrlKey) save()
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
        />
        <div className="row row--between">
          <span className="muted small">Esc para cancelar</span>
          <button className="btn btn--primary" onClick={save}>
            Pegar en el tablero
          </button>
        </div>
      </div>
    </div>
  )
}

/** Barra inferior: ayuda, pomodoro en curso y botón de ajustes. */
export function Hud(): React.JSX.Element {
  const active = useRoom((s) => s.active)
  const open = useRoom((s) => s.open)
  const phase = useRest((s) => s.phase)
  const paused = useRest((s) => s.pausedLeft !== null)
  const left = useRemaining()
  const task = useTasks((s) => s.tasks.find((t) => t.id === s.currentId))
  return (
    <>
      {!active && <footer className="hud">Pasa el mouse sobre un objeto y haz clic · teclas 0–9 · Esc para cerrar · Ctrl+Shift+N nota rápida</footer>}
      <div className="hud-right">
        {phase !== 'idle' && (
          <button className={`pill pill--${phase} ${paused ? 'is-paused' : ''}`} onClick={() => open('obj_cama')} title="Abrir el pomodoro">
            🍅 {PHASE_LABEL[phase]} · {fmtClock(left)}
            {paused ? ' (pausa)' : ''}
            {task && phase === 'work' ? <span className="pill__task"> · {task.title}</span> : null}
          </button>
        )}
        <button className="icon-btn icon-btn--glass" onClick={() => open('ajustes')} title="Ajustes" aria-label="Ajustes">
          ⚙️
        </button>
      </div>
    </>
  )
}
