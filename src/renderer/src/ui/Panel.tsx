import { useEffect } from 'react'
import { getRoomObject, ROOM_OBJECTS } from '../objectRegistry'
import { useRoom } from '../stores/useRoom'

// Panel flotante que muestra el módulo del objeto activo.
// En la fase 0 cada módulo es un espacio reservado con su descripción.
export function Panel(): React.JSX.Element | null {
  const active = useRoom((s) => s.active)
  const mode = useRoom((s) => s.mode)
  const open = useRoom((s) => s.open)
  const close = useRoom((s) => s.close)
  const toggleMode = useRoom((s) => s.toggleMode)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') return close()
      const match = ROOM_OBJECTS.find((o) => o.hotkey === e.key)
      if (match) open(match.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  if (!active) return null
  const object = getRoomObject(active)

  return (
    <aside className="panel" role="dialog" aria-label={object.module}>
      <header className="panel__header">
        <div>
          <p className="panel__eyebrow">{object.label}</p>
          <h2 className="panel__title">{object.module}</h2>
        </div>
        <button className="panel__close" onClick={close} aria-label="Cerrar">
          ✕
        </button>
      </header>
      <p className="panel__body">{object.description}</p>
      {object.id === 'obj_lampara' ? (
        <button className="panel__action" onClick={toggleMode}>
          {mode === 'night' ? 'Encender el día' : 'Volver a la noche'}
        </button>
      ) : (
        <p className="panel__hint">Módulo en construcción.</p>
      )}
    </aside>
  )
}
