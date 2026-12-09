import { useState } from 'react'
import { useHabits, type Habit } from '../../stores/data'
import { addDays, dayKey } from '../../lib/time'
import { ConfirmButton, Empty, InlineEdit } from '../../ui/kit'

/** Racha actual: días seguidos cumplidos hasta hoy (o ayer, si hoy aún no lo marcas). */
export function streak(h: Habit): number {
  const set = new Set(h.logs)
  let d = new Date()
  if (!set.has(dayKey(d))) d = addDays(d, -1)
  let n = 0
  while (set.has(dayKey(d))) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function bestStreak(h: Habit): number {
  const days = [...h.logs].sort()
  let best = 0
  let cur = 0
  let prev: string | null = null
  for (const d of days) {
    cur = prev && dayKey(addDays(new Date(prev + 'T00:00'), 1)) === d ? cur + 1 : 1
    best = Math.max(best, cur)
    prev = d
  }
  return best
}

/**
 * Salud de la planta (0 a 1): cuánto cumpliste tus hábitos en los últimos 7 días,
 * con más peso para los días recientes. Sin hábitos la planta está tranquila (0.7).
 * Hoy arranca en 0.5 y sube a 1 al completar todo: el día no ha terminado.
 */
export function plantHealth(habits: Habit[]): number {
  if (!habits.length) return 0.7
  let score = 0
  let total = 0
  for (let i = 0; i < 7; i++) {
    const k = dayKey(addDays(new Date(), -i))
    // solo cuentan los hábitos que ya existían ese día
    const alive = habits.filter((h) => dayKey(new Date(h.createdAt)) <= k || h.logs.includes(k))
    if (!alive.length) continue
    const w = 7 - i
    const done = alive.filter((h) => h.logs.includes(k)).length / alive.length
    // hoy cuenta solo lo que ya hiciste, sin castigar lo que falta del día
    score += (i === 0 ? 0.5 + done * 0.5 : done) * w
    total += w
  }
  return total ? score / total : 0.7
}

export const plantStage = (health: number): { icon: string; label: string } =>
  health > 0.85 ? { icon: '🌳', label: 'Frondosa' } : health > 0.65 ? { icon: '🌿', label: 'Creciendo' } : health > 0.4 ? { icon: '🌱', label: 'Necesita cuidado' } : { icon: '🥀', label: 'Marchita' }

export function HabitsModule(): React.JSX.Element {
  const { habits, add, rename, remove, toggle } = useHabits()
  const [name, setName] = useState('')
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6))
  const health = plantHealth(habits)
  const stage = plantStage(health)
  const todayDone = habits.filter((h) => h.logs.includes(dayKey())).length

  return (
    <div className="stack">
      <div className="plant-card">
        <span className="plant-card__icon">{stage.icon}</span>
        <div className="grow">
          <strong>{stage.label}</strong>
          <div className="meter">
            <div className="meter__fill" style={{ width: `${Math.round(health * 100)}%` }} />
          </div>
          <span className="muted small">
            Hoy: {todayDone} de {habits.length} · la planta de tu habitación crece cuando cumples tus hábitos y se marchita si los abandonas
          </span>
        </div>
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) add(name.trim())
          setName('')
        }}
      >
        <input className="input grow" placeholder="Nuevo hábito: dibujar 20 minutos, leer, caminar…" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn--primary">Agregar</button>
      </form>
      {habits.length ? (
        <div className="habits">
          <div className="habits__head">
            <span />
            {days.map((d) => (
              <span key={dayKey(d)} className={dayKey(d) === dayKey() ? 'is-today' : ''}>
                {d.toLocaleDateString('es', { weekday: 'narrow' })}
                <br />
                {d.getDate()}
              </span>
            ))}
            <span>Racha</span>
            <span />
          </div>
          {habits.map((h) => (
            <div key={h.id} className="habits__row">
              <InlineEdit value={h.name} onSave={(v) => rename(h.id, v)} />
              {days.map((d) => {
                const k = dayKey(d)
                const on = h.logs.includes(k)
                return (
                  <button key={k} className={`habit-dot ${on ? 'is-on' : ''} ${k === dayKey() ? 'is-today' : ''}`} onClick={() => toggle(h.id, k)} aria-label={`${h.name} ${k}`}>
                    {on ? '✓' : ''}
                  </button>
                )
              })}
              <span className="habits__streak" title={`Mejor racha: ${bestStreak(h)}`}>
                🔥 {streak(h)}
              </span>
              <ConfirmButton onConfirm={() => remove(h.id)}>✕</ConfirmButton>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon="🌱" title="Planta un hábito">
          Agrega uno o dos hábitos pequeños. Cada día que los marques, tu planta lo nota.
        </Empty>
      )}
    </div>
  )
}
