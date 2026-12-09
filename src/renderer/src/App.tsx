import { LoadingOverlay, RoomScene } from './scene/RoomScene'
import { Panel } from './ui/Panel'
import { Hud, QuickNote, Services, Toasts } from './ui/Overlays'
import { MiniPlayer } from './modules/music/MiniPlayer'
import { FocusOverlay } from './modules/tasks/FocusOverlay'

export default function App(): React.JSX.Element {
  return (
    <main className="app">
      <RoomScene />
      <LoadingOverlay />
      <Panel />
      <Hud />
      <MiniPlayer />
      <FocusOverlay />
      <QuickNote />
      <Toasts />
      <Services />
    </main>
  )
}
