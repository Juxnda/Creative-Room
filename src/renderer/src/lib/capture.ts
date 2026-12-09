// Captura de la habitación: el lienzo 3D se lee justo después de dibujar un cuadro.

let pending: ((url: string) => void) | null = null

export function captureRoom(): Promise<Blob> {
  return new Promise((resolve) => {
    pending = (dataUrl) => {
      void fetch(dataUrl)
        .then((r) => r.blob())
        .then(resolve)
    }
  })
}

/** Lo llama la escena 3D después de cada cuadro. */
export function onFrameRendered(canvas: HTMLCanvasElement): void {
  if (!pending) return
  const cb = pending
  pending = null
  cb(canvas.toDataURL('image/png'))
}
