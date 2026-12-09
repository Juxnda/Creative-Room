import { useEffect, useMemo, useState } from 'react'
import { useCalendar, useTasks, type CalEvent } from '../../stores/data'
import { dayKey, MONTHS, notify, WEEKDAYS } from '../../lib/time'
import { chime } from '../../lib/audio'
import { toast } from '../../stores/useRoom'
import { ConfirmButton, Empty } from '../../ui/kit'

export function ClockModule(): React.JSX.Element {
  const cal = useCalendar()
  const tasks = useTasks((s) => s.tasks)
  const [now, setNow] = useState(new Date())
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [sel, setSel] = useState(dayKey())
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('09:00')
  const [remind, setRemind] = useState(true)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const cells = useMemo(() => {
    const first = new Date(month)
    const offset = (first.getDay() + 6) % 7 // semana empieza en lunes
    const start = new Date(first)
    start.setDate(1 - offset)
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [month])

  const byDay = useMemo(() => {
    const m: Record<string, { ev: number; due: number }> = {}
    for (const e of cal.events) (m[e.date] ??= { ev: 0, due: 0 }).ev++
    for (const t of tasks) if (t.due && t.column !== 'done') (m[t.due] ??= { ev: 0, due: 0 }).due++
    return m
  }, [cal.events, tasks])

  const dayEvents = cal.events.filter((e) => e.date === sel).sort((a, b) => a.time.localeCompare(b.time))
  const dayTasks = tasks.filter((t) => t.due === sel && t.column !== 'done')
  const upcoming = cal.events
    .filter((e) => `${e.date}T${e.time}` >= `${dayKey()}T${now.toTimeString().slice(0, 5)}`)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    .slice(0, 5)
  const today = dayKey()
  const selDate = new Date(sel + 'T00:00')

  return (
    <div className="clock">
      <div className="clock__side stack">
        <div className="clock__now">
          <span className="clock__time">{now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</span>
          <span className="clock__secs">{String(now.getSeconds()).padStart(2, '0')}</span>
          <div className="muted">{now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
        <h4 className="h4">Próximos</h4>
        {upcoming.length ? (
          <ul className="list">
            {upcoming.map((e) => (
              <li key={e.id} className="event">
                <span className="event__when">
                  {e.date === today ? 'Hoy' : new Date(e.date + 'T00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' })} · {e.time}
                </span>
                <span>
                  {e.remind ? '⏰ ' : ''}
                  {e.title}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Nada programado. Elige un día y agrega un evento o alarma.</p>
        )}
      </div>
      <div className="clock__main stack">
        <div className="row row--between">
          <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            ‹
          </button>
          <strong className="cal__title">
            {MONTHS[month.getMonth()]} {month.getFullYear()}
          </strong>
          <div className="row">
            <button
              className="btn btn--xs"
              onClick={() => {
                const n = new Date()
                setMonth(new Date(n.getFullYear(), n.getMonth(), 1))
                setSel(dayKey())
              }}
            >
              Hoy
            </button>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              ›
            </button>
          </div>
        </div>
        <div className="cal">
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal__wd">
              {w}
            </span>
          ))}
          {cells.map((d) => {
            const k = dayKey(d)
            const info = byDay[k]
            return (
              <button key={k} className={`cal__day ${d.getMonth() !== month.getMonth() ? 'is-out' : ''} ${k === today ? 'is-today' : ''} ${k === sel ? 'is-sel' : ''}`} onClick={() => setSel(k)}>
                {d.getDate()}
                <span className="cal__dots">
                  {info?.ev ? <i className="dot dot--ev" /> : null}
                  {info?.due ? <i className="dot dot--due" /> : null}
                </span>
              </button>
            )
          })}
        </div>
        <h4 className="h4">{selDate.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>
        <form
          className="row wrap"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            cal.add({ title: title.trim(), date: sel, time, remind })
            setTitle('')
          }}
        >
          <input className="input grow" placeholder="Evento, entrega o alarma" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <label className="row small">
            <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} /> ⏰ Avisarme
          </label>
          <button className="btn btn--primary">Agregar</button>
        </form>
        {dayEvents.length || dayTasks.length ? (
          <ul className="list">
            {dayEvents.map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
            {dayTasks.map((t) => (
              <li key={t.id} className="event event--task">
                <span className="event__when">Entrega</span>
                <span>📌 {t.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="📅" title="Día libre" />
        )}
      </div>
    </div>
  )
}

function EventRow({ e }: { e: CalEvent }): React.JSX.Element {
  const { update, remove } = useCalendar()
  return (
    <li className="event">
      <span className="event__when">{e.time}</span>
      <span className="grow">{e.title}</span>
      <button className={`icon-btn ${e.remind ? 'is-on' : ''}`} title={e.remind ? 'Alarma activa' : 'Sin alarma'} onClick={() => update(e.id, { remind: !e.remind, notified: false })}>
        {e.remind ? '⏰' : '🔕'}
      </button>
      <ConfirmButton onConfirm={() => remove(e.id)}>✕</ConfirmButton>
    </li>
  )
}

/** Revisa las alarmas cada 15 segundos. */
export function useAlarms(): void {
  useEffect(() => {
    const check = (): void => {
      const now = new Date()
      const today = dayKey(now)
      const hm = now.toTimeString().slice(0, 5)
      const { events, update } = useCalendar.getState()
      for (const e of events) {
        if (!e.remind || e.notified) continue
        if (e.date < today || (e.date === today && e.time <= hm)) {
          update(e.id, { notified: true })
          // no avisar de cosas que pasaron hace más de una hora (p. ej. con la app cerrada)
          const when = new Date(`${e.date}T${e.time}`)
          if (now.getTime() - when.getTime() > 3600000) continue
          chime('alarm')
          notify(`⏰ ${e.title}`, `Son las ${e.time}`)
          toast(e.title, `Alarma de las ${e.time}`, '⏰')
        }
      }
    }
    check()
    const id = setInterval(check, 15000)
    return () => clearInterval(id)
  }, [])
}
