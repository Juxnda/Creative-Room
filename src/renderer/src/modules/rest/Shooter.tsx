import { useEffect, useRef, useState } from 'react'
import { useRest } from '../../stores/data'
import { sfx } from '../../lib/audio'

// Escuadrón Anti-Distracciones: derriba notificaciones, correos y alarmas.
// Cada 5 oleadas aparece el jefe: la Procrastinación.

interface Ent { x: number; y: number; vx: number; vy: number; r: number; hp: number; max: number; kind: string; t: number; cd: number }
interface Shot { x: number; y: number; vx: number; vy: number; enemy: boolean }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string }
interface Floating { x: number; y: number; text: string; life: number }

const ENEMIES: Record<string, { hp: number; speed: number; r: number; score: number; label: string }> = {
  '🔔': { hp: 1, speed: 70, r: 16, score: 10, label: 'Notificación' },
  '📧': { hp: 3, speed: 45, r: 18, score: 25, label: 'Correo' },
  '⏰': { hp: 1, speed: 150, r: 15, score: 20, label: 'Alarma' },
  '📱': { hp: 2, speed: 55, r: 17, score: 30, label: 'Celular' },
  '☕': { hp: 2, speed: 60, r: 16, score: 15, label: 'Antojo' }
}
const POWERS = ['⚡', '🛡️', '🎧', '❤️'] as const
type Power = (typeof POWERS)[number]

export default function Shooter(): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [ui, setUi] = useState<{ state: 'menu' | 'play' | 'pause' | 'over'; score: number; wave: number; lives: number; best: number; boss: number | null; msg: string }>({
    state: 'menu',
    score: 0,
    wave: 1,
    lives: 3,
    best: useRest.getState().shooter.best,
    boss: null,
    msg: ''
  })
  const game = useRef<ReturnType<typeof makeGame> | null>(null)

  useEffect(() => {
    const cv = canvas.current!
    const host = wrap.current!
    const g = makeGame(cv, setUi)
    game.current = g
    const ro = new ResizeObserver(() => g.resize(host.clientWidth, host.clientHeight))
    ro.observe(host)
    const key = (e: KeyboardEvent, down: boolean): void => {
      const k = e.key.toLowerCase()
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'a', 'd', 'w', 's'].includes(k)) {
        e.preventDefault()
        g.keys[k] = down
      }
      if (down && (k === 'escape' || k === 'p') && g.state === 'play') {
        e.preventDefault()
        e.stopImmediatePropagation()
        g.setState('pause')
      } else if (down && k === 'p' && g.state === 'pause') g.setState('play')
    }
    const kd = (e: KeyboardEvent): void => key(e, true)
    const ku = (e: KeyboardEvent): void => key(e, false)
    window.addEventListener('keydown', kd, true)
    window.addEventListener('keyup', ku, true)
    return () => {
      g.destroy()
      ro.disconnect()
      window.removeEventListener('keydown', kd, true)
      window.removeEventListener('keyup', ku, true)
    }
  }, [])

  return (
    <div className="shooter" ref={wrap}>
      <canvas
        ref={canvas}
        onPointerMove={(e) => {
          const r = canvas.current!.getBoundingClientRect()
          game.current?.pointer(e.clientX - r.left, e.clientY - r.top)
        }}
      />
      <div className="shooter__hud">
        <span>⭐ {ui.score}</span>
        <span>Oleada {ui.wave}</span>
        <span>{'❤️'.repeat(Math.max(0, ui.lives))}</span>
        <span className="muted">Récord {ui.best}</span>
      </div>
      {ui.boss !== null && (
        <div className="shooter__boss">
          <span>😴 Procrastinación</span>
          <div className="shooter__bossbar">
            <div style={{ width: `${ui.boss * 100}%` }} />
          </div>
        </div>
      )}
      {ui.msg && ui.state === 'play' && <div className="shooter__msg">{ui.msg}</div>}
      {ui.state !== 'play' && (
        <div className="shooter__overlay">
          {ui.state === 'menu' && (
            <>
              <h3>Escuadrón Anti-Distracciones</h3>
              <p>Muévete con el mouse o las flechas. Tu nave dispara sola.</p>
              <p className="shooter__legend">
                {Object.entries(ENEMIES).map(([k, v]) => (
                  <span key={k}>
                    {k} {v.label}
                  </span>
                ))}
              </p>
              <p className="muted">Recoge ⚡ disparo rápido · 🛡️ escudo · 🎧 modo enfoque · ❤️ vida. P o Esc para pausar.</p>
            </>
          )}
          {ui.state === 'pause' && <h3>Pausa</h3>}
          {ui.state === 'over' && (
            <>
              <h3>Las distracciones ganaron esta vez</h3>
              <p>
                ⭐ {ui.score} puntos · oleada {ui.wave}
                {ui.score >= ui.best && ui.score > 0 ? ' · ¡nuevo récord!' : ''}
              </p>
            </>
          )}
          <button className="btn btn--primary btn--lg" onClick={() => (ui.state === 'pause' ? game.current?.setState('play') : game.current?.start())}>
            {ui.state === 'pause' ? 'Seguir' : ui.state === 'over' ? 'Otra vez' : '▶ Despegar'}
          </button>
        </div>
      )}
    </div>
  )
}

type SetUi = React.Dispatch<React.SetStateAction<{ state: 'menu' | 'play' | 'pause' | 'over'; score: number; wave: number; lives: number; best: number; boss: number | null; msg: string }>>

function makeGame(cv: HTMLCanvasElement, setUi: SetUi) {
  const ctx = cv.getContext('2d')!
  let W = 800
  let H = 500
  let raf = 0
  let last = performance.now()
  const keys: Record<string, boolean> = {}
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7 }))
  let player = { x: 400, y: 440, tx: 400, ty: 440, inv: 0 }
  let shots: Shot[] = []
  let enemies: Ent[] = []
  let parts: Particle[] = []
  let texts: Floating[] = []
  let drops: { x: number; y: number; vy: number; p: Power }[] = []
  let score = 0
  let lives = 3
  let wave = 1
  let toSpawn = 0
  let spawnT = 0
  let fireT = 0
  let rapid = 0
  let shield = false
  let slow = 0
  let msgT = 0
  let bossAlive = false
  let usePointer = false
  const g = {
    keys,
    state: 'menu' as 'menu' | 'play' | 'pause' | 'over',
    setState: (s: 'menu' | 'play' | 'pause' | 'over') => {
      g.state = s
      setUi((u) => ({ ...u, state: s }))
      last = performance.now()
    },
    resize: (w: number, h: number) => {
      const dpr = window.devicePixelRatio || 1
      W = Math.max(320, w)
      H = Math.max(300, h)
      cv.width = W * dpr
      cv.height = H * dpr
      cv.style.width = W + 'px'
      cv.style.height = H + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      player.y = Math.min(player.y, H - 40)
    },
    pointer: (x: number, y: number) => {
      usePointer = true
      player.tx = x
      player.ty = Math.max(H * 0.45, y)
    },
    start: () => {
      player = { x: W / 2, y: H - 60, tx: W / 2, ty: H - 60, inv: 2 }
      shots = []
      enemies = []
      parts = []
      texts = []
      drops = []
      score = 0
      lives = 3
      wave = 1
      rapid = 0
      shield = false
      slow = 0
      bossAlive = false
      startWave()
      const st = useRest.getState()
      st.set({ shooter: { ...st.shooter, runs: st.shooter.runs + 1 } })
      g.setState('play')
      sync()
    },
    destroy: () => cancelAnimationFrame(raf)
  }

  const msg = (m: string): void => {
    msgT = 2.2
    setUi((u) => ({ ...u, msg: m }))
  }
  const sync = (): void =>
    setUi((u) => ({
      ...u,
      score,
      wave,
      lives,
      boss: bossAlive ? (enemies.find((e) => e.kind === 'boss')?.hp ?? 0) / (enemies.find((e) => e.kind === 'boss')?.max ?? 1) : null
    }))

  function startWave(): void {
    if (wave % 5 === 0) {
      const hp = 50 + wave * 12
      enemies.push({ x: W / 2, y: -80, vx: 90, vy: 40, r: 48, hp, max: hp, kind: 'boss', t: 0, cd: 2 })
      bossAlive = true
      msg('¡Llegó la Procrastinación!')
    } else {
      toSpawn = 6 + wave * 2
      msg(`Oleada ${wave}`)
    }
  }

  function spawn(): void {
    const pool = wave < 2 ? ['🔔'] : wave < 3 ? ['🔔', '📧'] : wave < 4 ? ['🔔', '📧', '⏰'] : ['🔔', '📧', '⏰', '📱', '☕']
    const kind = pool[Math.floor(Math.random() * pool.length)]
    const d = ENEMIES[kind]
    const hp = d.hp + Math.floor(wave / 6)
    enemies.push({ x: 30 + Math.random() * (W - 60), y: -30, vx: (Math.random() - 0.5) * 60, vy: d.speed * (1 + wave * 0.04), r: d.r, hp, max: hp, kind, t: Math.random() * 6, cd: 1 + Math.random() * 2 })
  }

  function boom(x: number, y: number, color: string, n = 14): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 40 + Math.random() * 180
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.5, color })
    }
  }

  function hurt(): void {
    if (player.inv > 0) return
    if (shield) {
      shield = false
      player.inv = 1
      sfx('hit')
      return
    }
    lives -= 1
    player.inv = 2
    sfx('hurt')
    boom(player.x, player.y, '#ff8fa3', 24)
    sync()
    if (lives <= 0) {
      const st = useRest.getState()
      const best = Math.max(st.shooter.best, score)
      st.set({ shooter: { ...st.shooter, best } })
      setUi((u) => ({ ...u, best }))
      g.setState('over')
    }
  }

  function update(dt: number): void {
    // movimiento
    const sp = 360
    if (keys['arrowleft'] || keys['a']) ((player.tx = player.x - sp * dt), (usePointer = false))
    if (keys['arrowright'] || keys['d']) ((player.tx = player.x + sp * dt), (usePointer = false))
    if (keys['arrowup'] || keys['w']) ((player.ty = player.y - sp * dt), (usePointer = false))
    if (keys['arrowdown'] || keys['s']) ((player.ty = player.y + sp * dt), (usePointer = false))
    player.tx = Math.max(20, Math.min(W - 20, player.tx))
    player.ty = Math.max(H * 0.45, Math.min(H - 24, player.ty))
    const follow = usePointer ? Math.min(1, dt * 14) : 1
    player.x += (player.tx - player.x) * follow
    player.y += (player.ty - player.y) * follow
    player.inv = Math.max(0, player.inv - dt)
    rapid = Math.max(0, rapid - dt)
    slow = Math.max(0, slow - dt)
    if (msgT > 0 && (msgT -= dt) <= 0) setUi((u) => ({ ...u, msg: '' }))

    // disparo automático
    fireT -= dt
    if (fireT <= 0) {
      fireT = rapid > 0 ? 0.08 : 0.2
      shots.push({ x: player.x, y: player.y - 18, vx: 0, vy: -620, enemy: false })
      if (rapid > 0) {
        shots.push({ x: player.x - 10, y: player.y - 10, vx: -90, vy: -600, enemy: false }, { x: player.x + 10, y: player.y - 10, vx: 90, vy: -600, enemy: false })
      }
      sfx('shoot')
    }

    // aparición
    if (toSpawn > 0) {
      spawnT -= dt
      if (spawnT <= 0) {
        spawn()
        toSpawn--
        spawnT = Math.max(0.25, 0.9 - wave * 0.04)
      }
    } else if (!enemies.length) {
      wave++
      startWave()
      sync()
    }

    const ef = slow > 0 ? 0.4 : 1
    for (const e of enemies) {
      e.t += dt
      if (e.kind === 'boss') {
        if (e.y < 90) e.y += 50 * dt
        e.x += e.vx * dt * ef
        if (e.x < 70 || e.x > W - 70) e.vx *= -1
        e.cd -= dt * ef
        if (e.cd <= 0) {
          const phase = e.hp / e.max
          const n = phase < 0.5 ? 11 : 7
          for (let i = 0; i < n; i++) {
            const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.22
            shots.push({ x: e.x, y: e.y + 30, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, enemy: true })
          }
          e.cd = phase < 0.5 ? 1.1 : 1.6
        }
        continue
      }
      if (e.kind === '🔔') e.x += Math.sin(e.t * 3) * 80 * dt * ef
      else if (e.kind === '⏰' && e.y > 40) e.vx += (player.x - e.x) * dt * 0.8
      else if (e.kind === '📱') {
        e.cd -= dt * ef
        if (e.cd <= 0 && e.y > 0) {
          const a = Math.atan2(player.y - e.y, player.x - e.x)
          shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, enemy: true })
          e.cd = 2.2
        }
      }
      e.x += e.vx * dt * ef
      e.y += e.vy * dt * ef
      if (e.x < 15 || e.x > W - 15) e.vx *= -1
    }

    for (const s of shots) {
      const f = s.enemy ? ef : 1
      s.x += s.vx * dt * f
      s.y += s.vy * dt * f
    }

    // choques: disparos del jugador contra enemigos
    for (const s of shots) {
      if (s.enemy) continue
      for (const e of enemies) {
        if (e.hp <= 0) continue
        if ((s.x - e.x) ** 2 + (s.y - e.y) ** 2 < e.r * e.r) {
          parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.1, color: '#fff' })
          s.y = -999
          e.hp -= 1
          sfx('hit')
          if (e.hp <= 0) {
            const pts = e.kind === 'boss' ? 500 + wave * 50 : ENEMIES[e.kind].score
            score += pts
            texts.push({ x: e.x, y: e.y, text: `+${pts}`, life: 0.9 })
            boom(e.x, e.y, e.kind === 'boss' ? '#ffd36b' : '#b9a6ff', e.kind === 'boss' ? 80 : 14)
            sfx('boom')
            if (e.kind === 'boss') {
              bossAlive = false
              const st = useRest.getState()
              st.set({ shooter: { ...st.shooter, bossKills: st.shooter.bossKills + 1 } })
              msg('¡Venciste a la Procrastinación!')
              drops.push({ x: e.x, y: e.y, vy: 80, p: '❤️' })
            } else if (Math.random() < (e.kind === '☕' ? 0.6 : 0.08)) {
              drops.push({ x: e.x, y: e.y, vy: 90, p: POWERS[Math.floor(Math.random() * POWERS.length)] })
            }
          }
          sync()
          break
        }
      }
    }
    // choques contra el jugador
    for (const s of shots) if (s.enemy && (s.x - player.x) ** 2 + (s.y - player.y) ** 2 < 14 * 14) ((s.y = H + 999), hurt())
    for (const e of enemies) {
      if (e.hp > 0 && (e.x - player.x) ** 2 + (e.y - player.y) ** 2 < (e.r + 12) ** 2) {
        if (e.kind !== 'boss') e.hp = 0
        hurt()
      }
      if (e.kind !== 'boss' && e.y > H + 30) e.hp = 0 // se escapó
    }
    for (const d of drops) {
      d.y += d.vy * dt
      if ((d.x - player.x) ** 2 + (d.y - player.y) ** 2 < 26 * 26) {
        d.y = H + 999
        sfx('power')
        if (d.p === '⚡') rapid = 8
        if (d.p === '🛡️') shield = true
        if (d.p === '🎧') slow = 6
        if (d.p === '❤️') lives = Math.min(5, lives + 1)
        msg({ '⚡': 'Disparo rápido', '🛡️': 'Escudo activo', '🎧': 'Modo enfoque', '❤️': '+1 vida' }[d.p])
        sync()
      }
    }

    shots = shots.filter((s) => s.y > -20 && s.y < H + 20 && s.x > -20 && s.x < W + 20)
    enemies = enemies.filter((e) => e.hp > 0)
    drops = drops.filter((d) => d.y < H + 30)
    for (const p of parts) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= dt
    }
    parts = parts.filter((p) => p.life > 0)
    for (const t of texts) ((t.y -= 40 * dt), (t.life -= dt))
    texts = texts.filter((t) => t.life > 0)
  }

  function draw(t: number): void {
    const grd = ctx.createLinearGradient(0, 0, 0, H)
    grd.addColorStop(0, '#0f0d24')
    grd.addColorStop(1, '#251d4a')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, W, H)
    for (const s of stars) {
      const y = (s.y * H + t * 0.03 * s.z) % H
      ctx.fillStyle = `rgba(220,215,255,${0.3 + s.z * 0.5})`
      ctx.fillRect(s.x * W, y, s.z * 2, s.z * 2)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const e of enemies) {
      if (e.kind === 'boss') {
        ctx.save()
        ctx.shadowColor = '#8d6bff'
        ctx.shadowBlur = 30
        ctx.font = '84px "Segoe UI Emoji", sans-serif'
        ctx.fillText('😴', e.x, e.y + Math.sin(e.t * 2) * 6)
        ctx.restore()
        ctx.font = '20px "Segoe UI Emoji", sans-serif'
        ctx.fillText('💤', e.x + 46, e.y - 40 + Math.sin(e.t * 3) * 6)
      } else {
        ctx.font = `${e.r * 1.8}px "Segoe UI Emoji", sans-serif`
        ctx.fillText(e.kind, e.x, e.y)
      }
    }
    for (const d of drops) {
      ctx.font = '24px "Segoe UI Emoji", sans-serif'
      ctx.fillText(d.p, d.x, d.y)
    }
    for (const s of shots) {
      ctx.fillStyle = s.enemy ? '#ff7a9c' : '#ffd36b'
      if (s.enemy) {
        ctx.beginPath()
        ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      } else ctx.fillRect(s.x - 1.5, s.y - 7, 3, 12)
    }
    // nave
    if (g.state !== 'over' && (player.inv <= 0 || Math.floor(t / 90) % 2 === 0)) {
      ctx.save()
      ctx.translate(player.x, player.y)
      ctx.fillStyle = '#ffb85c'
      ctx.beginPath()
      ctx.moveTo(0, -18)
      ctx.lineTo(14, 14)
      ctx.lineTo(0, 8)
      ctx.lineTo(-14, 14)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#7fd6ff'
      ctx.beginPath()
      ctx.arc(0, -2, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = `rgba(255,140,80,${0.6 + Math.random() * 0.4})`
      ctx.fillRect(-3, 10, 6, 6 + Math.random() * 6)
      if (shield) {
        ctx.strokeStyle = 'rgba(127,214,255,0.8)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, 24, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, p.life * 2)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4)
    }
    ctx.globalAlpha = 1
    ctx.font = 'bold 15px "Segoe UI", sans-serif'
    ctx.fillStyle = '#ffe3a8'
    for (const tx of texts) ctx.fillText(tx.text, tx.x, tx.y)
    if (slow > 0) {
      ctx.fillStyle = 'rgba(120,160,255,0.08)'
      ctx.fillRect(0, 0, W, H)
    }
  }

  function frame(t: number): void {
    const dt = Math.min(0.05, (t - last) / 1000)
    last = t
    if (g.state === 'play') update(dt)
    draw(t)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return g
}
