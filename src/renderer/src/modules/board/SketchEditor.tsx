import { useEffect, useMemo, useRef, useState } from 'react'
import { Excalidraw, exportToBlob } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { useBoard, useGallery, type Sketch } from '../../stores/data'
import { useRoom, toast } from '../../stores/useRoom'
import { saveImage } from '../../lib/storage'

// Excalidraw se carga solo al abrir un boceto (es la pieza más pesada de la app).
type Api = { getSceneElements: () => readonly unknown[]; getAppState: () => Record<string, unknown>; getFiles: () => Record<string, unknown> }

export default function SketchEditor({ sketch, onBack }: { sketch: Sketch; onBack: () => void }): React.JSX.Element {
  const save = useBoard((s) => s.saveSketch)
  const mode = useRoom((s) => s.mode)
  const api = useRef<Api | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const last = useRef(sketch.scene)
  const [saved, setSaved] = useState(true)

  const initialData = useMemo(() => {
    try {
      const d = JSON.parse(sketch.scene || '{}')
      return { elements: d.elements ?? [], files: d.files ?? {}, appState: { viewBackgroundColor: d.bg ?? '#fdfbf4', currentItemFontFamily: 5 }, scrollToContent: true }
    } catch {
      return { elements: [], appState: {} }
    }
    // solo al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sketch.id])

  const flush = (): void => {
    const a = api.current
    if (!a) return
    const scene = JSON.stringify({ elements: a.getSceneElements(), files: a.getFiles(), bg: a.getAppState().viewBackgroundColor })
    if (scene === last.current) return setSaved(true)
    last.current = scene
    save({ ...useBoard.getState().sketches.find((s) => s.id === sketch.id)!, scene, updatedAt: Date.now() })
    setSaved(true)
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    flush()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toGallery = async (): Promise<void> => {
    const a = api.current
    if (!a) return
    const blob = await exportToBlob({
      elements: a.getSceneElements() as never,
      appState: { ...a.getAppState(), exportBackground: true, exportWithDarkMode: false } as never,
      files: a.getFiles() as never,
      mimeType: 'image/png',
      exportPadding: 24
    })
    const url = await saveImage(blob, 'png')
    useGallery.getState().add({ url, title: sketch.name, description: 'Boceto del tablero', date: Date.now(), source: 'propio' })
    toast('Boceto enviado a la galería', sketch.name, '📸')
  }

  return (
    <div className="sketch">
      <div className="row row--between sketch__bar">
        <button className="btn btn--sm" onClick={onBack}>
          ← Bocetos
        </button>
        <strong>{sketch.name}</strong>
        <div className="row">
          <span className="muted small">{saved ? 'Guardado' : 'Guardando…'}</span>
          <button className="btn btn--sm" onClick={() => void toGallery()}>
            📸 A la galería
          </button>
        </div>
      </div>
      <div className="sketch__canvas">
        <Excalidraw
          excalidrawAPI={(a) => (api.current = a as unknown as Api)}
          initialData={initialData as never}
          langCode="es-ES"
          theme={mode === 'night' ? 'dark' : 'light'}
          UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: { saveFileToDisk: true } } }}
          onChange={() => {
            setSaved(false)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(flush, 800)
          }}
        />
      </div>
    </div>
  )
}
