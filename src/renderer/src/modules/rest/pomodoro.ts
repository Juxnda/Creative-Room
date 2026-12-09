import { useEffect, useState } from 'react'
import { useRest, useSettings, useTasks, type Phase } from '../../stores/data'
import { chime } from '../../lib/audio'
import { notify } from '../../lib/time'
import { toast } from '../../stores/useRoom'

// Temporizador pomodoro global: sigue corriendo con el panel cerrado.

export const PHASE_LABEL: Record<Phase, string> = { idle: 'Listo', work: 'Enfoque', short: 'Pausa corta', long: 'Pausa larga' }

const minutesOf = (p: Exclude<Phase, 'idle'>): number => {
  const s = useSettings.getState().pomodoro
  return p === 'work' ? s.work : p === 'short' ? s.short : s.long
}

export function startPhase(p: Exclude<Phase, 'idle'>): void {
  useRest.getState().set({ phase: p, endsAt: Date.now() + minutesOf(p) * 60000, pausedLeft: null })
  chime('start')
}

export function pause(): void {
  const s = useRest.getState()
  if (s.phase === 'idle' || s.pausedLeft !== null) return
  s.set({ pausedLeft: Math.max(0, s.endsAt - Date.now()) })
}

export function resume(): void {
  const s = useRest.getState()
  if (s.pausedLeft === null) return
  s.set({ endsAt: Date.now() + s.pausedLeft, pausedLeft: null })
}

export function reset(): void {
  useRest.getState().set({ phase: 'idle', pausedLeft: null, endsAt: 0 })
}

/** Termina la fase actual. Si `early` es verdadero se registran solo los minutos realmente trabajados. */
export function complete(early = false): void {
  const s = useRest.getState()
  if (s.phase === 'idle') return
  const total = minutesOf(s.phase)
  const left = s.pausedLeft ?? Math.max(0, s.endsAt - Date.now())
  const minutes = early ? Math.round(total - left / 60000) : total
  if (minutes >= 1) {
    s.logSession({ start: Date.now() - minutes * 60000, minutes, type: s.phase, taskId: s.phase === 'work' ? (useTasks.getState().currentId ?? undefined) : undefined })
  }
  if (s.phase === 'work') {
    const cycle = s.cycle + 1
    const long = cycle % useSettings.getState().pomodoro.cycles === 0
    s.set({ cycle })
    if (!early) {
      chime('end')
      notify('¡Bloque de enfoque terminado!', long ? 'Te ganaste una pausa larga.' : 'Toma una pausa corta: estírate, toma agua.')
      toast('Bloque de enfoque terminado', long ? 'Pausa larga en marcha' : 'Pausa corta en marcha', '🍅')
    }
    startPhase(long ? 'long' : 'short')
  } else {
    if (!early) {
      chime('end')
      notify('Fin de la pausa', 'Cuando quieras, empieza el siguiente bloque.')
      toast('Fin de la pausa', 'Inicia otro bloque cuando quieras', '☕')
    }
    reset()
  }
}

/** Revisa cada medio segundo si la fase terminó. Se monta una sola vez en la app. */
export function usePomodoroTicker(): void {
  useEffect(() => {
    const id = setInterval(() => {
      const s = useRest.getState()
      if (s.phase === 'idle' || s.pausedLeft !== null || Date.now() < s.endsAt) return
      // si la app estuvo cerrada mucho después de que terminara la fase, no se cuenta como hecha
      if (Date.now() - s.endsAt > 2 * 60000) reset()
      else complete()
    }, 500)
    return () => clearInterval(id)
  }, [])
}

/** Milisegundos restantes, actualizados en pantalla. */
export function useRemaining(): number {
  const phase = useRest((s) => s.phase)
  const endsAt = useRest((s) => s.endsAt)
  const pausedLeft = useRest((s) => s.pausedLeft)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (phase === 'idle' || pausedLeft !== null) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [phase, pausedLeft])
  if (phase === 'idle') return minutesOf('work') * 60000
  return pausedLeft ?? Math.max(0, endsAt - now)
}

export function phaseTotal(p: Phase): number {
  return (p === 'idle' ? minutesOf('work') : minutesOf(p)) * 60000
}
