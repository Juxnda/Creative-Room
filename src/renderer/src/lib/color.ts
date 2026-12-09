// Utilidades de color: extracción de paletas (k-means) y armonías.

export const toHex = (r: number, g: number, b: number): string => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

export const fromHex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Color de texto legible (negro o blanco) sobre un fondo. */
export const inkOn = (hex: string): string => {
  const [r, g, b] = fromHex(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1b1830' : '#ffffff'
}

export function hsl(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const k = (n: number): number => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255)
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

/** Extrae los colores dominantes de una imagen con k-means. */
export async function extractPalette(src: string, k = 6): Promise<string[]> {
  const img = await loadImage(src)
  const size = 96
  const c = document.createElement('canvas')
  const ratio = img.width / img.height
  c.width = ratio >= 1 ? size : Math.round(size * ratio)
  c.height = ratio >= 1 ? Math.round(size / ratio) : size
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, c.width, c.height)
  const data = ctx.getImageData(0, 0, c.width, c.height).data
  const px: number[][] = []
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) px.push([data[i], data[i + 1], data[i + 2]])
  if (!px.length) return []
  // centros iniciales: k-means++ simplificado
  const centers: number[][] = [px[Math.floor(Math.random() * px.length)]]
  while (centers.length < k) {
    let best = px[0]
    let bestD = -1
    for (let i = 0; i < px.length; i += 7) {
      const d = Math.min(...centers.map((c) => (c[0] - px[i][0]) ** 2 + (c[1] - px[i][1]) ** 2 + (c[2] - px[i][2]) ** 2))
      if (d > bestD) ((bestD = d), (best = px[i]))
    }
    centers.push([...best])
  }
  const counts = new Array(k).fill(0)
  for (let it = 0; it < 10; it++) {
    const sums = centers.map(() => [0, 0, 0])
    counts.fill(0)
    for (const p of px) {
      let bi = 0
      let bd = Infinity
      for (let j = 0; j < k; j++) {
        const d = (centers[j][0] - p[0]) ** 2 + (centers[j][1] - p[1]) ** 2 + (centers[j][2] - p[2]) ** 2
        if (d < bd) ((bd = d), (bi = j))
      }
      sums[bi][0] += p[0]
      sums[bi][1] += p[1]
      sums[bi][2] += p[2]
      counts[bi]++
    }
    for (let j = 0; j < k; j++) if (counts[j]) centers[j] = sums[j].map((v) => v / counts[j])
  }
  return centers
    .map((c, i) => ({ c, n: counts[i] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => toHex(x.c[0], x.c[1], x.c[2]))
}

export type Harmony = 'análoga' | 'complementaria' | 'triádica' | 'monocromática' | 'pastel' | 'nocturna'
export const HARMONIES: Harmony[] = ['análoga', 'complementaria', 'triádica', 'monocromática', 'pastel', 'nocturna']

/** Genera una paleta armónica a partir de un tono al azar. */
export function randomPalette(h: Harmony = HARMONIES[Math.floor(Math.random() * HARMONIES.length)], base = Math.random() * 360): string[] {
  const j = (n: number): number => n + (Math.random() - 0.5) * 8
  switch (h) {
    case 'análoga':
      return [-40, -20, 0, 20, 40].map((d, i) => hsl((base + d + 360) % 360, j(60), j(30 + i * 10)))
    case 'complementaria':
      return [hsl(base, j(65), j(25)), hsl(base, j(55), j(45)), hsl(base, j(30), j(88)), hsl((base + 180) % 360, j(70), j(55)), hsl((base + 180) % 360, j(60), j(35))]
    case 'triádica':
      return [hsl(base, j(65), j(50)), hsl((base + 120) % 360, j(55), j(55)), hsl((base + 240) % 360, j(60), j(50)), hsl(base, j(20), j(92)), hsl(base, j(30), j(15))]
    case 'monocromática':
      return [15, 30, 48, 68, 88].map((l) => hsl(base, j(55), j(l)))
    case 'pastel':
      return [0, 60, 130, 200, 280].map((d) => hsl((base + d) % 360, j(70), j(82)))
    case 'nocturna':
      return [hsl(245, j(45), j(14)), hsl(255, j(35), j(28)), hsl((base + 360) % 360, j(70), j(62)), hsl(35, j(90), j(65)), hsl(260, j(30), j(85))]
  }
}
