import { RoomScene } from './scene/RoomScene'
import { Panel } from './ui/Panel'

export default function App(): React.JSX.Element {
  return (
    <main className="app">
      <RoomScene />
      <Panel />
      <footer className="hud">
        Creative Room · pasa el mouse sobre un objeto y haz clic · teclas 1–9 · Esc para cerrar
      </footer>
    </main>
  )
}
