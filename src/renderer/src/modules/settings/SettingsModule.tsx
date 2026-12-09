import { useState } from 'react'
import { useSettings } from '../../stores/data'
import { notify } from '../../lib/time'
import { chime } from '../../lib/audio'
import { useRoom } from '../../stores/useRoom'
import { Toggle } from '../../ui/kit'
import { searchYouTube } from '../music/player'

export function SettingsModule(): React.JSX.Element {
  const s = useSettings()
  const open = useRoom((r) => r.open)
  const [key, setKey] = useState(s.youtubeKey)
  const [test, setTest] = useState<'idle' | 'ok' | 'error' | 'loading'>('idle')
  const [msg, setMsg] = useState('')

  const check = async (): Promise<void> => {
    setTest('loading')
    try {
      await searchYouTube('lofi', key.trim())
      s.set({ youtubeKey: key.trim() })
      setTest('ok')
    } catch (e) {
      setTest('error')
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="stack">
      <section className="settings-block">
        <h4 className="h4">🎵 Búsqueda en YouTube</h4>
        <p className="muted small">
          Para buscar canciones por nombre necesitas una clave gratuita de la API de YouTube (100 búsquedas al día, sin costo). Sin clave igual puedes pegar enlaces y usar las radios.
        </p>
        <ol className="steps small">
          <li>
            Entra a{' '}
            <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">
              Google Cloud Console
            </a>{' '}
            con tu cuenta de Google y crea un proyecto.
          </li>
          <li>Activa «YouTube Data API v3».</li>
          <li>Ve a Credenciales → Crear credenciales → Clave de API, cópiala y pégala aquí.</li>
        </ol>
        <div className="row">
          <input className="input grow" type="password" placeholder="Clave de API" value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="btn btn--primary" onClick={() => void check()} disabled={!key.trim() || test === 'loading'}>
            {test === 'loading' ? 'Probando…' : 'Guardar y probar'}
          </button>
        </div>
        {test === 'ok' && <p className="ok small">✓ La clave funciona.</p>}
        {test === 'error' && <p className="notice small">La clave no funcionó: {msg}</p>}
        {s.youtubeKey && (
          <button
            className="link small"
            onClick={() => {
              s.set({ youtubeKey: '' })
              setKey('')
              setTest('idle')
            }}
          >
            Quitar clave guardada
          </button>
        )}
      </section>

      <section className="settings-block">
        <h4 className="h4">🛏️ Descanso</h4>
        <Toggle checked={s.gamesOnlyOnBreak} onChange={(v) => s.set({ gamesOnlyOnBreak: v })} label="Bloquear los juegos durante los bloques de enfoque" />
        <p className="muted small">
          Duraciones actuales: {s.pomodoro.work} min de enfoque, {s.pomodoro.short} de pausa corta, {s.pomodoro.long} de pausa larga. Se cambian desde la cama → Pomodoro.
        </p>
      </section>

      <section className="settings-block">
        <h4 className="h4">💡 Luz y clima</h4>
        <Toggle checked={s.autoLamp} onChange={(v) => s.set({ autoLamp: v })} label="Día y noche automáticos según la hora" />
        <div className="row">
          <span className="small">Ciudad: {s.city?.name ?? 'sin elegir'}</span>
          <button className="btn btn--xs" onClick={() => open('obj_ventana')}>
            Cambiar
          </button>
        </div>
      </section>

      <section className="settings-block">
        <h4 className="h4">🔔 Avisos</h4>
        <button
          className="btn btn--sm"
          onClick={() => {
            chime('alarm')
            notify('Creative Room', 'Así se ven tus avisos de pomodoro y alarmas.')
          }}
        >
          Probar sonido y notificación
        </button>
      </section>

      <section className="settings-block">
        <h4 className="h4">⌨️ Atajos</h4>
        <ul className="small muted shortcuts">
          <li>
            <kbd>0</kbd>–<kbd>9</kbd> abren los objetos · <kbd>Esc</kbd> cierra el panel
          </li>
          <li>
            <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> nota rápida, incluso con la app minimizada
          </li>
          <li>
            <kbd>Espacio</kbd> genera otra paleta en Librería → Paletas
          </li>
        </ul>
      </section>
      <p className="muted small">Tus datos se guardan solo en esta PC, en la carpeta de la app. Nada se sube a internet.</p>
    </div>
  )
}
