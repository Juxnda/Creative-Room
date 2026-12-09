import { useEffect } from 'react'
import { useSettings } from '../../stores/data'
import { useRoom } from '../../stores/useRoom'
import { Toggle } from '../../ui/kit'

const DAY_START = 7
const NIGHT_START = 18
export const modeForHour = (h: number): 'day' | 'night' => (h >= DAY_START && h < NIGHT_START ? 'day' : 'night')

export function LampModule(): React.JSX.Element {
  const mode = useRoom((s) => s.mode)
  const toggle = useRoom((s) => s.toggleMode)
  const auto = useSettings((s) => s.autoLamp)
  const set = useSettings((s) => s.set)
  return (
    <div className="stack">
      <div className={`lamp-hero lamp-hero--${mode}`}>
        <span className="lamp-hero__icon">{mode === 'night' ? '🌙' : '☀️'}</span>
        <span>{mode === 'night' ? 'Noche: luz cálida de lámpara' : 'Día: luz natural por la ventana'}</span>
      </div>
      <button
        className="btn btn--primary btn--lg btn--block"
        onClick={() => {
          toggle()
          if (auto) set({ autoLamp: false })
        }}
      >
        {mode === 'night' ? '☀️ Encender el día' : '🌙 Volver a la noche'}
      </button>
      <Toggle checked={auto} onChange={(v) => set({ autoLamp: v })} label={`Automático según la hora (día de ${DAY_START}:00 a ${NIGHT_START}:00)`} />
      <p className="muted small">También puedes hacer clic directamente sobre la lámpara de la habitación.</p>
    </div>
  )
}

/** Cambia la luz sola cuando el modo automático está activo. */
export function useAutoLamp(): void {
  const auto = useSettings((s) => s.autoLamp)
  useEffect(() => {
    if (!auto) return
    const apply = (): void => useRoom.getState().setMode(modeForHour(new Date().getHours()))
    apply()
    const id = setInterval(apply, 60000)
    return () => clearInterval(id)
  }, [auto])
}
