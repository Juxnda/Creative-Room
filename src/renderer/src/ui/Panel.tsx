import { useEffect, type ComponentType } from 'react'
import { getRoomObject, ROOM_OBJECTS, type ObjectId } from '../objectRegistry'
import { useRoom, type PanelId } from '../stores/useRoom'
import { MusicModule, SleeveDisc } from '../modules/music/MusicModule'
import { BoardModule } from '../modules/board/BoardModule'
import { RestModule } from '../modules/rest/RestModule'
import { LibraryModule } from '../modules/library/LibraryModule'
import { TasksModule } from '../modules/tasks/TasksModule'
import { LampModule } from '../modules/lamp/LampModule'
import { ClockModule } from '../modules/clock/ClockModule'
import { HabitsModule } from '../modules/habits/HabitsModule'
import { WeatherModule } from '../modules/weather/WeatherModule'
import { GalleryModule } from '../modules/gallery/GalleryModule'
import { AchievementsModule } from '../modules/achievements/AchievementsModule'
import { SettingsModule } from '../modules/settings/SettingsModule'

type Size = 'side' | 'wide' | 'full'
// decor: piezas que asoman fuera del panel (p. ej. el disco que sale de la funda)
const MODULES: Record<PanelId, { C: ComponentType; size: Size; decor?: ComponentType }> = {
  obj_vinilos: { C: MusicModule, size: 'wide', decor: SleeveDisc },
  obj_tablero: { C: BoardModule, size: 'full' },
  obj_cama: { C: RestModule, size: 'wide' },
  obj_libreria: { C: LibraryModule, size: 'wide' },
  obj_monitor: { C: TasksModule, size: 'wide' },
  obj_lampara: { C: LampModule, size: 'side' },
  obj_reloj: { C: ClockModule, size: 'wide' },
  obj_planta: { C: HabitsModule, size: 'side' },
  obj_ventana: { C: WeatherModule, size: 'side' },
  obj_camara: { C: GalleryModule, size: 'wide' },
  obj_figuritas: { C: AchievementsModule, size: 'wide' },
  ajustes: { C: SettingsModule, size: 'side' }
}

/** Ancho que ocupa el panel en pantalla (lo usa la cámara para centrar el objeto en el espacio libre). */
export function panelWidth(id: PanelId | null, viewport: number): number {
  if (!id) return 0
  const size = MODULES[id].size
  if (size === 'side') return 440 + 24
  if (size === 'wide') return Math.min(980, Math.max(800, viewport - 460)) + 24
  return viewport
}

const isTyping = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null
  return !!el?.closest?.('input, textarea, select, [contenteditable="true"], .excalidraw, .panel')
}

export function Panel(): React.JSX.Element | null {
  const active = useRoom((s) => s.active)
  const open = useRoom((s) => s.open)
  const close = useRoom((s) => s.close)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
      if (e.key === 'Escape') {
        if ((e.target as HTMLElement | null)?.closest?.('.excalidraw')) return
        return close()
      }
      if (isTyping(e.target)) return
      const match = ROOM_OBJECTS.find((o) => o.hotkey === e.key)
      if (match) {
        // que la tecla no termine escrita en el campo que el módulo enfoca al abrirse
        e.preventDefault()
        open(match.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  if (!active) return null
  const { C, size, decor: Decor } = MODULES[active]
  const head =
    active === 'ajustes'
      ? { label: 'Creative Room', module: 'Ajustes' }
      : (({ label, module }) => ({ label, module }))(getRoomObject(active as ObjectId))

  return (
    <aside key={active} className={`panel panel--${size} panel--${active}`} role="dialog" aria-label={head.module}>
      {Decor && <Decor />}
      <header className="panel__header">
        <div>
          <p className="panel__eyebrow">{head.label}</p>
          <h2 className="panel__title">{head.module}</h2>
        </div>
        <button className="panel__close" onClick={close} aria-label="Cerrar" title="Cerrar (Esc)">
          ✕
        </button>
      </header>
      <div className="panel__content">
        <C />
      </div>
    </aside>
  )
}
