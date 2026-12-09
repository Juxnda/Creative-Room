import { useState } from 'react'
import { useGallery, useLibrary, type GalleryItem } from '../../stores/data'
import { extOf, removeImage, saveImage } from '../../lib/storage'
import { captureRoom } from '../../lib/capture'
import { useRoom, toast } from '../../stores/useRoom'
import { ConfirmButton, Empty, ImageDrop, Lightbox } from '../../ui/kit'

const SOURCES: { id: 'todo' | GalleryItem['source']; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'propio', label: 'Mis trabajos' },
  { id: 'brief', label: 'Briefs' },
  { id: 'captura', label: 'Capturas' }
]

export function GalleryModule(): React.JSX.Element {
  const g = useGallery()
  const [filter, setFilter] = useState<(typeof SOURCES)[number]['id']>('todo')
  const [view, setView] = useState<GalleryItem | null>(null)
  const items = filter === 'todo' ? g.items : g.items.filter((i) => i.source === filter)

  const add = async (files: File[]): Promise<void> => {
    for (const f of files) {
      const url = await saveImage(f, extOf(f))
      g.add({ url, title: f.name.replace(/\.[^.]+$/, ''), description: '', date: Date.now(), source: 'propio' })
    }
  }

  const capture = async (): Promise<void> => {
    // se cierra el panel para que la cámara vuelva a la vista completa
    useRoom.getState().close()
    await new Promise((r) => setTimeout(r, 1000))
    const blob = await captureRoom()
    const url = await saveImage(blob, 'png')
    useGallery.getState().add({ url, title: `Mi habitación · ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'long' })}`, description: '', date: Date.now(), source: 'captura' })
    toast('¡Clic!', 'La captura está en la galería (cámara)', '📸')
  }

  const del = async (it: GalleryItem): Promise<void> => {
    g.remove(it.id)
    setView(null)
    const used = useLibrary.getState().images.some((i) => i.url === it.url) || useLibrary.getState().briefs.some((b) => b.result === it.url)
    if (!used) await removeImage(it.url)
  }

  return (
    <div className="module">
      <div className="row row--between wrap">
        <div className="row wrap">
          {SOURCES.map((s) => (
            <button key={s.id} className={`chip ${filter === s.id ? 'is-active' : ''}`} onClick={() => setFilter(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <button className="btn btn--primary" onClick={() => void capture()}>
          📸 Capturar la habitación
        </button>
      </div>
      <ImageDrop paste onFiles={(f) => void add(f)}>
        <span>🖼️ Suelta tus trabajos terminados aquí, pégalos con Ctrl+V o haz clic para elegirlos</span>
      </ImageDrop>
      {items.length ? (
        <div className="gallery">
          {items.map((it) => (
            <figure key={it.id} className="frame" onClick={() => setView(it)}>
              <img src={it.url} alt={it.title} loading="lazy" />
              <figcaption>
                <span>{it.title}</span>
                <span className="muted small">{new Date(it.date).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <Empty icon="📷" title="Tu muro de trabajos">
          Aquí llegan tus bocetos exportados, los resultados de tus briefs y las capturas de la habitación.
        </Empty>
      )}
      {view && (
        <Lightbox src={view.url} onClose={() => setView(null)}>
          <input className="input" value={view.title} onChange={(e) => (setView({ ...view, title: e.target.value }), g.update(view.id, { title: e.target.value }))} />
          <textarea className="input" rows={2} placeholder="Descripción, herramientas, aprendizajes…" value={view.description} onChange={(e) => (setView({ ...view, description: e.target.value }), g.update(view.id, { description: e.target.value }))} />
          <div className="row">
            <a className="btn btn--sm" href={view.url} download={`${view.title || 'imagen'}.png`}>
              ⬇ Descargar
            </a>
            <ConfirmButton className="btn btn--sm" onConfirm={() => void del(view)}>
              Borrar
            </ConfirmButton>
          </div>
        </Lightbox>
      )}
    </div>
  )
}
