// Todo el sonido de la app se genera con Web Audio: no hay archivos de audio que descargar.

let ctx: AudioContext | null = null
export function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Nota corta tipo campanita (solitario, logros). */
export function playNote(freq: number, { duration = 0.6, gain = 0.12, type = 'sine' as OscillatorType, delay = 0 } = {}): void {
  const a = audio()
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const o2 = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.value = freq
  o2.type = 'sine'
  o2.frequency.value = freq * 2.01
  const g2 = a.createGain()
  g2.gain.value = 0.25
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(g)
  o2.connect(g2).connect(g)
  g.connect(a.destination)
  o.start(t)
  o2.start(t)
  o.stop(t + duration + 0.05)
  o2.stop(t + duration + 0.05)
}

// escala pentatónica menor: cualquier combinación suena bien
const PENTA = [0, 3, 5, 7, 10]
export function pentatonic(step: number, base = 220): number {
  const oct = Math.floor(step / PENTA.length)
  const n = PENTA[((step % PENTA.length) + PENTA.length) % PENTA.length]
  return base * Math.pow(2, oct + n / 12)
}

export function chime(kind: 'start' | 'end' | 'alarm' | 'achievement' = 'end'): void {
  const seqs: Record<string, number[]> = {
    start: [4, 6, 8],
    end: [8, 6, 4, 7],
    alarm: [5, 8, 5, 8, 5, 8, 10],
    achievement: [5, 7, 9, 12]
  }
  seqs[kind].forEach((s, i) => playNote(pentatonic(s, 330), { delay: i * (kind === 'alarm' ? 0.22 : 0.16), duration: 0.9, gain: 0.1 }))
}

export function sfx(kind: 'shoot' | 'hit' | 'boom' | 'power' | 'hurt'): void {
  const a = audio()
  const t = a.currentTime
  const o = a.createOscillator()
  const g = a.createGain()
  const cfg = {
    shoot: { type: 'square', f0: 880, f1: 440, d: 0.07, v: 0.025 },
    hit: { type: 'triangle', f0: 300, f1: 120, d: 0.08, v: 0.06 },
    boom: { type: 'sawtooth', f0: 160, f1: 40, d: 0.35, v: 0.07 },
    power: { type: 'sine', f0: 400, f1: 1200, d: 0.25, v: 0.08 },
    hurt: { type: 'sawtooth', f0: 220, f1: 60, d: 0.4, v: 0.09 }
  }[kind] as { type: OscillatorType; f0: number; f1: number; d: number; v: number }
  o.type = cfg.type
  o.frequency.setValueAtTime(cfg.f0, t)
  o.frequency.exponentialRampToValueAtTime(cfg.f1, t + cfg.d)
  g.gain.setValueAtTime(cfg.v, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.d)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + cfg.d + 0.02)
}

// ---------------- sonidos de ambiente ----------------

function noiseBuffer(a: AudioContext, color: 'white' | 'pink' | 'brown'): AudioBuffer {
  const len = a.sampleRate * 4
  const buf = a.createBuffer(2, len, a.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      if (color === 'white') d[i] = w * 0.5
      else if (color === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179
        b1 = 0.99332 * b1 + w * 0.0750759
        b2 = 0.969 * b2 + w * 0.153852
        b3 = 0.8665 * b3 + w * 0.3104856
        b4 = 0.55 * b4 + w * 0.5329522
        b5 = -0.7616 * b5 - w * 0.016898
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
        b6 = w * 0.115926
      } else {
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.5
      }
    }
  }
  return buf
}

export type AmbientId = 'lluvia' | 'fuego' | 'viento' | 'olas' | 'bosque' | 'cafe' | 'ruido'
export const AMBIENTS: { id: AmbientId; label: string; icon: string }[] = [
  { id: 'lluvia', label: 'Lluvia', icon: '🌧️' },
  { id: 'fuego', label: 'Chimenea', icon: '🔥' },
  { id: 'viento', label: 'Viento', icon: '🍃' },
  { id: 'olas', label: 'Olas', icon: '🌊' },
  { id: 'bosque', label: 'Bosque', icon: '🐦' },
  { id: 'cafe', label: 'Cafetería', icon: '☕' },
  { id: 'ruido', label: 'Ruido marrón', icon: '🟤' }
]

interface Voice { out: GainNode; stop: () => void }
const voices = new Map<AmbientId, Voice>()
const buffers: Partial<Record<'white' | 'pink' | 'brown', AudioBuffer>> = {}
const buffer = (a: AudioContext, c: 'white' | 'pink' | 'brown'): AudioBuffer => (buffers[c] ??= noiseBuffer(a, c))

function loop(a: AudioContext, c: 'white' | 'pink' | 'brown'): AudioBufferSourceNode {
  const s = a.createBufferSource()
  s.buffer = buffer(a, c)
  s.loop = true
  s.loopStart = Math.random()
  s.start(0, Math.random() * 3)
  return s
}

function lfo(a: AudioContext, rate: number, depth: number, target: AudioParam): OscillatorNode {
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.value = rate
  g.gain.value = depth
  o.connect(g).connect(target)
  o.start()
  return o
}

/** Dispara sonidos cortos al azar (gotas, chasquidos, pájaros, tazas). */
function sprinkle(a: AudioContext, out: AudioNode, everyMs: number, play: (t: number) => void): () => void {
  let alive = true
  const tick = (): void => {
    if (!alive) return
    play(a.currentTime + 0.02)
    setTimeout(tick, everyMs * (0.3 + Math.random() * 1.4))
  }
  setTimeout(tick, everyMs * Math.random())
  void out
  return () => {
    alive = false
  }
}

function blip(a: AudioContext, out: AudioNode, t: number, f0: number, f1: number, d: number, v: number, type: OscillatorType = 'sine'): void {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(f1, t + d)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(v, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + d + 0.02)
}

function burst(a: AudioContext, out: AudioNode, t: number, d: number, v: number, freq: number, q = 1): void {
  const s = a.createBufferSource()
  s.buffer = buffer(a, 'white')
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = a.createGain()
  g.gain.setValueAtTime(v, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  s.connect(f).connect(g).connect(out)
  s.start(t, Math.random() * 3)
  s.stop(t + d + 0.02)
}

function build(id: AmbientId, a: AudioContext, out: GainNode): () => void {
  const nodes: AudioScheduledSourceNode[] = []
  const cancels: (() => void)[] = []
  const filt = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => {
    const n = a.createBiquadFilter()
    n.type = type
    n.frequency.value = f
    n.Q.value = q
    return n
  }
  switch (id) {
    case 'lluvia': {
      const s = loop(a, 'pink')
      const hp = filt('highpass', 600)
      const lp = filt('lowpass', 7000)
      const g = a.createGain()
      g.gain.value = 0.55
      s.connect(hp).connect(lp).connect(g).connect(out)
      nodes.push(s)
      cancels.push(sprinkle(a, out, 60, (t) => burst(a, out, t, 0.03, 0.12 * Math.random(), 2500 + Math.random() * 4000, 3)))
      break
    }
    case 'fuego': {
      const s = loop(a, 'brown')
      const lp = filt('lowpass', 400)
      const g = a.createGain()
      g.gain.value = 0.6
      s.connect(lp).connect(g).connect(out)
      nodes.push(s, lfo(a, 0.3, 0.15, g.gain))
      cancels.push(sprinkle(a, out, 140, (t) => burst(a, out, t, 0.02 + Math.random() * 0.04, 0.25 * Math.random(), 1500 + Math.random() * 3000, 2)))
      break
    }
    case 'viento': {
      const s = loop(a, 'pink')
      const bp = filt('bandpass', 500, 1.2)
      const g = a.createGain()
      g.gain.value = 0.7
      s.connect(bp).connect(g).connect(out)
      nodes.push(s, lfo(a, 0.07, 300, bp.frequency), lfo(a, 0.11, 0.35, g.gain))
      break
    }
    case 'olas': {
      const s = loop(a, 'brown')
      const lp = filt('lowpass', 900)
      const g = a.createGain()
      g.gain.value = 0.45
      s.connect(lp).connect(g).connect(out)
      nodes.push(s, lfo(a, 0.09, 0.4, g.gain), lfo(a, 0.09, 500, lp.frequency))
      break
    }
    case 'bosque': {
      const s = loop(a, 'pink')
      const bp = filt('bandpass', 1200, 0.5)
      const g = a.createGain()
      g.gain.value = 0.12
      s.connect(bp).connect(g).connect(out)
      nodes.push(s)
      cancels.push(
        sprinkle(a, out, 1400, (t) => {
          const base = 2000 + Math.random() * 2500
          const n = 2 + Math.floor(Math.random() * 4)
          for (let i = 0; i < n; i++) blip(a, out, t + i * 0.09, base * (1 + Math.random() * 0.3), base * 0.8, 0.07, 0.04)
        })
      )
      break
    }
    case 'cafe': {
      const s = loop(a, 'pink')
      const bp = filt('bandpass', 700, 0.4)
      const g = a.createGain()
      g.gain.value = 0.5
      s.connect(bp).connect(g).connect(out)
      nodes.push(s, lfo(a, 0.5, 0.08, g.gain))
      cancels.push(sprinkle(a, out, 2200, (t) => blip(a, out, t, 3200 + Math.random() * 1500, 3000, 0.25, 0.03, 'triangle')))
      break
    }
    case 'ruido': {
      const s = loop(a, 'brown')
      const lp = filt('lowpass', 600)
      s.connect(lp).connect(out)
      nodes.push(s)
      break
    }
  }
  return () => {
    cancels.forEach((c) => c())
    nodes.forEach((n) => {
      try {
        n.stop()
      } catch {
        /* ya detenido */
      }
    })
  }
}

export function setAmbient(id: AmbientId, volume: number): void {
  const a = audio()
  let v = voices.get(id)
  if (volume <= 0) {
    if (v) {
      const voice = v
      voice.out.gain.setTargetAtTime(0, a.currentTime, 0.2)
      setTimeout(() => voice.stop(), 900)
      voices.delete(id)
    }
    return
  }
  if (!v) {
    const out = a.createGain()
    out.gain.value = 0
    out.connect(a.destination)
    v = { out, stop: () => undefined }
    const stop = build(id, a, out)
    v.stop = () => {
      stop()
      out.disconnect()
    }
    voices.set(id, v)
  }
  v.out.gain.setTargetAtTime(volume * 0.6, a.currentTime, 0.25)
}
