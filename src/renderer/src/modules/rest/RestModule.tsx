import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useRest, useSettings, useTasks } from '../../stores/data'
import { AMBIENTS, setAmbient, type AmbientId } from '../../lib/audio'
import { dayKey, fmtClock } from '../../lib/time'
import { Stat, Tabs } from '../../ui/kit'
import { complete, pause, PHASE_LABEL, phaseTotal, reset, resume, startPhase, useRemaining } from './pomodoro'

const Solitaire = lazy(() => import('./Solitaire'))
const Shooter = lazy(() => import('./Shooter'))

type Tab = 'pomodoro' | 'respirar' | 'sonidos' | 'solitario' | 'naves'

export function RestModule(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('pomodoro')
  const phase = useRest((s) => s.phase)
  const lock = useSettings((s) => s.gamesOnlyOnBreak) && phase === 'work'
  const game = tab === 'solitario' || tab === 'naves'
  return (
    <div className="module">
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'pomodoro', label: 'Pomodoro', icon: '🍅' },
          { id: 'respirar', label: 'Respirar', icon: '🫧' },
          { id: 'sonidos', label: 'Sonidos', icon: '🌧️' },
          { id: 'solitario', label: 'Solitario Nocturno', icon: '🃏' },
          { id: 'naves', label: 'Escuadrón', icon: '🚀' }
        ]}
      />
      {tab === 'pomodoro' && <Pomodoro />}
      {tab === 'respirar' && <Breathing />}
      {tab === 'sonidos' && <Sounds />}
      {game && lock && (
        <div className="empty">
          <div className="empty__icon">🔒</div>
          <p className="empty__title">Los juegos se abren en tu pausa</p>
          <div className="empty__body">Estás en un bloque de enfoque. Puedes cambiar esto en Ajustes.</div>
        </div>
      )}
      {game && !lock && (
        <Suspense fallback={<div className="loading">Cargando…</div>}>
          {tab === 'solitario' ? <Solitaire /> : <Shooter />}
        </Suspense>
      )}
    </div>
  )
}

function Pomodoro(): React.JSX.Element {
  const r = useRest()
  const settings = useSettings()
  const tasks = useTasks()
  const left = useRemaining()
  const total = phaseTotal(r.phase)
  const pct = 1 - left / total
  const today = dayKey()
  const stats = useMemo(() => {
    const work = r.sessions.filter((s) => s.type === 'work')
    const todays = work.filter((s) => dayKey(new Date(s.start)) === today)
    const week: { d: string; m: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const k = dayKey(d)
      week.push({ d: d.toLocaleDateString('es', { weekday: 'short' }).slice(0, 2), m: work.filter((s) => dayKey(new Date(s.start)) === k).reduce((a, s) => a + s.minutes, 0) })
    }
    return { todayMin: todays.reduce((a, s) => a + s.minutes, 0), todayCount: todays.length, total: work.reduce((a, s) => a + s.minutes, 0), week }
  }, [r.sessions, today])
  const max = Math.max(60, ...stats.week.map((w) => w.m))
  const R = 92
  const C = 2 * Math.PI * R
  const pending = tasks.tasks.filter((t) => t.column !== 'done')

  return (
    <div className="pomo">
      <div className="pomo__timer">
        <svg viewBox="0 0 220 220" className={`pomo__ring pomo__ring--${r.phase}`}>
          <circle cx="110" cy="110" r={R} className="pomo__track" />
          <circle cx="110" cy="110" r={R} className="pomo__bar" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 110 110)" />
        </svg>
        <div className="pomo__center">
          <span className="pomo__phase">{PHASE_LABEL[r.phase]}</span>
          <span className="pomo__time">{fmtClock(left)}</span>
          <span className="muted small">
            Bloque {r.phase === 'work' || r.phase === 'idle' ? (r.cycle % settings.pomodoro.cycles) + 1 : r.cycle % settings.pomodoro.cycles || settings.pomodoro.cycles} de {settings.pomodoro.cycles}
          </span>
        </div>
      </div>
      <div className="row row--center">
        {r.phase === 'idle' ? (
          <>
            <button className="btn btn--primary btn--lg" onClick={() => startPhase('work')}>
              ▶ Empezar enfoque
            </button>
            <button className="btn" onClick={() => startPhase('short')}>
              Pausa corta
            </button>
          </>
        ) : (
          <>
            {r.pausedLeft === null ? (
              <button className="btn btn--primary btn--lg" onClick={pause}>
                ⏸ Pausar
              </button>
            ) : (
              <button className="btn btn--primary btn--lg" onClick={resume}>
                ▶ Seguir
              </button>
            )}
            <button className="btn" onClick={() => complete(true)} title="Termina ahora y pasa a la siguiente fase">
              ⏭ Saltar
            </button>
            <button className="btn btn--ghost" onClick={reset}>
              ⟲ Reiniciar
            </button>
          </>
        )}
      </div>
      <label className="field">
        <span>Trabajando en</span>
        <select className="select" value={tasks.currentId ?? ''} onChange={(e) => tasks.setCurrent(e.target.value || null)}>
          <option value="">— sin tarea —</option>
          {pending.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <div className="stats-row">
        <Stat icon="🍅" value={stats.todayCount} label="bloques hoy" />
        <Stat icon="⏱️" value={`${Math.floor(stats.todayMin / 60)}h ${stats.todayMin % 60}m`} label="enfocado hoy" />
        <Stat icon="📈" value={`${Math.round(stats.total / 60)}h`} label="en total" />
      </div>
      <div className="bars" aria-label="Minutos de enfoque en los últimos 7 días">
        {stats.week.map((w, i) => (
          <div key={i} className="bars__col" title={`${w.m} min`}>
            <div className="bars__bar" style={{ height: `${(w.m / max) * 100}%` }} />
            <span>{w.d}</span>
          </div>
        ))}
      </div>
      <details className="details">
        <summary>Duraciones</summary>
        <div className="row wrap">
          {(
            [
              ['work', 'Enfoque'],
              ['short', 'Pausa corta'],
              ['long', 'Pausa larga'],
              ['cycles', 'Bloques por ciclo']
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="field field--inline">
              <span>{l}</span>
              <input
                className="input input--num"
                type="number"
                min={1}
                max={k === 'cycles' ? 8 : 120}
                value={settings.pomodoro[k]}
                onChange={(e) => settings.set({ pomodoro: { ...settings.pomodoro, [k]: Math.max(1, Number(e.target.value) || 1) } })}
              />
            </label>
          ))}
        </div>
      </details>
    </div>
  )
}

const PATTERNS = [
  { id: 'caja', name: 'Respiración cuadrada', desc: 'Calma y concentración', steps: [['Inhala', 4], ['Sostén', 4], ['Exhala', 4], ['Sostén', 4]] },
  { id: '478', name: '4 · 7 · 8', desc: 'Para soltar la tensión', steps: [['Inhala', 4], ['Sostén', 7], ['Exhala', 8]] },
  { id: 'lenta', name: 'Respiración lenta', desc: 'Seis respiraciones por minuto', steps: [['Inhala', 5], ['Exhala', 5]] }
] as const

function Breathing(): React.JSX.Element {
  const [pid, setPid] = useState<(typeof PATTERNS)[number]['id']>('caja')
  const [running, setRunning] = useState(false)
  const [step, setStep] = useState(0)
  const [count, setCount] = useState(0)
  const [rounds, setRounds] = useState(0)
  const p = PATTERNS.find((x) => x.id === pid)!
  const addBreath = (): void => useRest.getState().set({ breaths: useRest.getState().breaths + 1 })
  const ref = useRef({ step: 0, count: 0 })

  useEffect(() => {
    if (!running) return
    ref.current = { step: 0, count: p.steps[0][1] }
    setStep(0)
    setCount(p.steps[0][1])
    const id = setInterval(() => {
      const c = ref.current
      c.count -= 1
      if (c.count <= 0) {
        c.step = (c.step + 1) % p.steps.length
        c.count = p.steps[c.step][1]
        if (c.step === 0) {
          setRounds((r) => r + 1)
          addBreath()
        }
      }
      setStep(c.step)
      setCount(c.count)
    }, 1000)
    return () => clearInterval(id)
  }, [running, p])

  const [label, secs] = p.steps[step]
  const scale = !running ? 0.6 : label === 'Inhala' ? 1 : label === 'Exhala' ? 0.55 : step === 1 ? 1 : 0.55
  return (
    <div className="breath">
      <div className="row row--center wrap">
        {PATTERNS.map((x) => (
          <button
            key={x.id}
            className={`chip ${pid === x.id ? 'is-active' : ''}`}
            onClick={() => {
              setPid(x.id)
              setRunning(false)
              setRounds(0)
            }}
          >
            {x.name} <span className="muted">· {x.desc}</span>
          </button>
        ))}
      </div>
      <div className="breath__stage">
        <div className="breath__orb" style={{ transform: `scale(${scale})`, transitionDuration: `${running ? secs : 0.6}s` }} />
        <div className="breath__text">
          {running ? (
            <>
              <strong>{label}</strong>
              <span>{count}</span>
            </>
          ) : (
            <strong>Listo</strong>
          )}
        </div>
      </div>
      <div className="row row--center">
        <button className="btn btn--primary btn--lg" onClick={() => setRunning(!running)}>
          {running ? 'Detener' : '▶ Empezar'}
        </button>
        <span className="muted">{rounds} ciclos</span>
      </div>
    </div>
  )
}

const ambientLevels: Partial<Record<AmbientId, number>> = {}
function Sounds(): React.JSX.Element {
  const [levels, setLevels] = useState<Partial<Record<AmbientId, number>>>({ ...ambientLevels })
  const set = (id: AmbientId, v: number): void => {
    ambientLevels[id] = v
    setAmbient(id, v)
    setLevels({ ...ambientLevels })
  }
  const anyOn = Object.values(levels).some((v) => (v ?? 0) > 0)
  const preset = (p: Partial<Record<AmbientId, number>>): void => {
    for (const a of AMBIENTS) set(a.id, p[a.id] ?? 0)
  }
  return (
    <div className="stack">
      <p className="muted">Mezcla tu propio ambiente. Los sonidos se generan en vivo y siguen sonando aunque cierres el panel.</p>
      <div className="row wrap">
        <button className="chip" onClick={() => preset({ lluvia: 0.7, fuego: 0.4 })}>🏠 Tormenta en casa</button>
        <button className="chip" onClick={() => preset({ olas: 0.6, viento: 0.3 })}>🏖️ Playa de noche</button>
        <button className="chip" onClick={() => preset({ bosque: 0.6, viento: 0.25 })}>🌲 Bosque</button>
        <button className="chip" onClick={() => preset({ cafe: 0.6, lluvia: 0.25 })}>☕ Café lluvioso</button>
        {anyOn && (
          <button className="chip" onClick={() => preset({})}>
            🔇 Silencio
          </button>
        )}
      </div>
      <div className="mixer">
        {AMBIENTS.map((a) => (
          <div key={a.id} className={`mixer__ch ${(levels[a.id] ?? 0) > 0 ? 'is-on' : ''}`}>
            <button className="mixer__btn" onClick={() => set(a.id, (levels[a.id] ?? 0) > 0 ? 0 : 0.6)}>
              <span className="mixer__icon">{a.icon}</span>
              {a.label}
            </button>
            <input type="range" min={0} max={1} step={0.01} value={levels[a.id] ?? 0} onChange={(e) => set(a.id, Number(e.target.value))} />
          </div>
        ))}
      </div>
    </div>
  )
}
