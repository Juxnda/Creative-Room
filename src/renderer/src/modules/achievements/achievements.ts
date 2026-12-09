import { useEffect } from 'react'
import { useAchievements, useBoard, useCalendar, useGallery, useHabits, useLibrary, useMusic, useRest, useTasks } from '../../stores/data'
import { toast } from '../../stores/useRoom'
import { chime } from '../../lib/audio'
import { streak } from '../habits/HabitsModule'

// Logros: cada uno revisa los datos guardados. Se evalúan solos cuando algo cambia.

export interface Snapshot {
  focusMin: number
  sessions: number
  longestDay: number
  tasksDone: number
  tasks: number
  sketches: number
  notes: number
  ideas: number
  ideaSessions: number
  briefs: number
  briefsDone: number
  images: number
  palettes: number
  gallery: number
  captures: number
  habits: number
  bestStreak: number
  events: number
  solWins: number
  solBest: number | null
  shooterBest: number
  bossKills: number
  breaths: number
  minutesListened: number
  nightOwl: boolean
  earlyBird: boolean
}

export function snapshot(): Snapshot {
  const rest = useRest.getState()
  const work = rest.sessions.filter((s) => s.type === 'work')
  const perDay: Record<string, number> = {}
  let nightOwl = false
  let earlyBird = false
  for (const s of work) {
    const d = new Date(s.start)
    const k = d.toDateString()
    perDay[k] = (perDay[k] ?? 0) + s.minutes
    const h = d.getHours()
    if (h >= 0 && h < 4) nightOwl = true
    if (h >= 5 && h < 7) earlyBird = true
  }
  const lib = useLibrary.getState()
  const gal = useGallery.getState().items
  const habits = useHabits.getState().habits
  const tasks = useTasks.getState().tasks
  return {
    focusMin: work.reduce((a, s) => a + s.minutes, 0),
    sessions: work.length,
    longestDay: Math.max(0, ...Object.values(perDay)),
    tasksDone: tasks.filter((t) => t.column === 'done').length,
    tasks: tasks.length,
    sketches: useBoard.getState().sketches.length,
    notes: useBoard.getState().notes.length,
    ideas: lib.ideaSessions.reduce((a, s) => a + s.ideas.filter((i) => i.text.trim()).length, 0),
    ideaSessions: lib.ideaSessions.length,
    briefs: lib.briefs.length,
    briefsDone: lib.briefs.filter((b) => b.status === 'terminado').length,
    images: lib.images.length,
    palettes: lib.palettes.length,
    gallery: gal.length,
    captures: gal.filter((g) => g.source === 'captura').length,
    habits: habits.length,
    bestStreak: Math.max(0, ...habits.map(streak)),
    events: useCalendar.getState().events.length,
    solWins: rest.solitaire.wins,
    solBest: rest.solitaire.bestTime,
    shooterBest: rest.shooter.best,
    bossKills: rest.shooter.bossKills,
    breaths: rest.breaths,
    minutesListened: useMusic.getState().minutesListened,
    nightOwl,
    earlyBird
  }
}

export interface Achievement { id: string; icon: string; name: string; desc: string; test: (s: Snapshot) => boolean; progress?: (s: Snapshot) => [number, number] }

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-focus', icon: '🍅', name: 'Primer tomate', desc: 'Completa tu primer bloque de enfoque.', test: (s) => s.sessions >= 1 },
  { id: 'focus-10h', icon: '⏳', name: 'Diez horas de foco', desc: 'Acumula 10 horas de enfoque.', test: (s) => s.focusMin >= 600, progress: (s) => [s.focusMin, 600] },
  { id: 'focus-50h', icon: '🏔️', name: 'Montaña de horas', desc: 'Acumula 50 horas de enfoque.', test: (s) => s.focusMin >= 3000, progress: (s) => [s.focusMin, 3000] },
  { id: 'deep-day', icon: '🌊', name: 'Día profundo', desc: 'Enfócate 4 horas en un solo día.', test: (s) => s.longestDay >= 240, progress: (s) => [s.longestDay, 240] },
  { id: 'night-owl', icon: '🦉', name: 'Búho creativo', desc: 'Termina un bloque de enfoque entre la medianoche y las 4 a. m.', test: (s) => s.nightOwl },
  { id: 'early-bird', icon: '🐓', name: 'Madrugador', desc: 'Empieza un bloque antes de las 7 a. m.', test: (s) => s.earlyBird },
  { id: 'task-1', icon: '✅', name: 'Tachado', desc: 'Termina tu primera tarea.', test: (s) => s.tasksDone >= 1 },
  { id: 'task-25', icon: '📦', name: 'Entregador', desc: 'Termina 25 tareas.', test: (s) => s.tasksDone >= 25, progress: (s) => [s.tasksDone, 25] },
  { id: 'task-100', icon: '🏆', name: 'Cien entregas', desc: 'Termina 100 tareas.', test: (s) => s.tasksDone >= 100, progress: (s) => [s.tasksDone, 100] },
  { id: 'sketch-1', icon: '✏️', name: 'Primer trazo', desc: 'Crea un boceto en el tablero.', test: (s) => s.sketches >= 1 },
  { id: 'sketch-10', icon: '📐', name: 'Cuaderno lleno', desc: 'Crea 10 bocetos.', test: (s) => s.sketches >= 10, progress: (s) => [s.sketches, 10] },
  { id: 'notes-20', icon: '🗒️', name: 'Corcho repleto', desc: 'Pega 20 post-its.', test: (s) => s.notes >= 20, progress: (s) => [s.notes, 20] },
  { id: 'ideas-50', icon: '💡', name: 'Lluvia torrencial', desc: 'Anota 50 ideas.', test: (s) => s.ideas >= 50, progress: (s) => [s.ideas, 50] },
  { id: 'ideas-sessions', icon: '🌀', name: 'Mente inquieta', desc: 'Haz 10 sesiones de lluvia de ideas.', test: (s) => s.ideaSessions >= 10, progress: (s) => [s.ideaSessions, 10] },
  { id: 'brief-1', icon: '📋', name: 'Primer encargo', desc: 'Termina un brief adjuntando tu resultado.', test: (s) => s.briefsDone >= 1 },
  { id: 'brief-10', icon: '🎯', name: 'Estudio en marcha', desc: 'Termina 10 briefs.', test: (s) => s.briefsDone >= 10, progress: (s) => [s.briefsDone, 10] },
  { id: 'refs-30', icon: '🖼️', name: 'Coleccionista', desc: 'Guarda 30 referencias.', test: (s) => s.images >= 30, progress: (s) => [s.images, 30] },
  { id: 'palettes-10', icon: '🎨', name: 'Ojo de color', desc: 'Guarda 10 paletas.', test: (s) => s.palettes >= 10, progress: (s) => [s.palettes, 10] },
  { id: 'gallery-10', icon: '🧱', name: 'Muro propio', desc: 'Ten 10 trabajos en la galería.', test: (s) => s.gallery >= 10, progress: (s) => [s.gallery, 10] },
  { id: 'capture', icon: '📸', name: 'Recuerdo', desc: 'Captura tu habitación.', test: (s) => s.captures >= 1 },
  { id: 'habit-7', icon: '🌿', name: 'Pulgar verde', desc: 'Mantén una racha de 7 días.', test: (s) => s.bestStreak >= 7, progress: (s) => [s.bestStreak, 7] },
  { id: 'habit-30', icon: '🌳', name: 'Árbol firme', desc: 'Mantén una racha de 30 días.', test: (s) => s.bestStreak >= 30, progress: (s) => [s.bestStreak, 30] },
  { id: 'calendar', icon: '📅', name: 'Agenda al día', desc: 'Agenda 10 eventos o alarmas.', test: (s) => s.events >= 10, progress: (s) => [s.events, 10] },
  { id: 'sol-1', icon: '🃏', name: 'Cielo despejado', desc: 'Gana una partida de Solitario Nocturno.', test: (s) => s.solWins >= 1 },
  { id: 'sol-fast', icon: '⚡', name: 'Estrella fugaz', desc: 'Gana el solitario en menos de 4 minutos.', test: (s) => s.solBest !== null && s.solBest < 240 },
  { id: 'boss', icon: '😴', name: 'Adiós, procrastinación', desc: 'Vence al jefe del Escuadrón.', test: (s) => s.bossKills >= 1 },
  { id: 'shooter-5k', icon: '🚀', name: 'As del escuadrón', desc: 'Consigue 5.000 puntos en una partida.', test: (s) => s.shooterBest >= 5000, progress: (s) => [s.shooterBest, 5000] },
  { id: 'breath', icon: '🫧', name: 'Respira', desc: 'Completa 20 ciclos de respiración.', test: (s) => s.breaths >= 20, progress: (s) => [s.breaths, 20] },
  { id: 'music', icon: '🎶', name: 'Banda sonora', desc: 'Escucha 10 horas de música.', test: (s) => s.minutesListened >= 600, progress: (s) => [s.minutesListened, 600] }
]

/** Vigila los datos y desbloquea logros con un aviso. Se monta una vez. */
export function useAchievementWatcher(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    let first = true
    const evaluate = (): void => {
      const s = snapshot()
      const { unlock } = useAchievements.getState()
      for (const a of ACHIEVEMENTS) {
        if (a.test(s) && unlock(a.id) && !first) {
          chime('achievement')
          toast(`Logro: ${a.name}`, a.desc, a.icon)
        }
      }
      first = false
    }
    const schedule = (): void => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(evaluate, 600)
    }
    // los datos se leen del disco al arrancar: esperar un momento antes de la primera revisión
    const start = setTimeout(evaluate, 2500)
    const subs = [useRest, useTasks, useBoard, useLibrary, useGallery, useHabits, useCalendar, useMusic].map((st) => (st as unknown as { subscribe: (f: () => void) => () => void }).subscribe(schedule))
    return () => {
      clearTimeout(start)
      if (timer) clearTimeout(timer)
      subs.forEach((u) => u())
    }
  }, [])
}
