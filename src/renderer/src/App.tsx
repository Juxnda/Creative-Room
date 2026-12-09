import { LoadingOverlay, RoomScene } from './scene/RoomScene'
import { Panel } from './ui/Panel'

export default function App(): React.JSX.Element {
  return (
    <main className="app">
      <RoomScene />
      <LoadingOverlay />
      <Panel />
      <footer className="hud">
        Pasa el mouse sobre un objeto y haz clic · teclas 1–9 · Esc para cerrar · la lámpara cambia entre día y noche
      </footer>
    </main>
  )
}
