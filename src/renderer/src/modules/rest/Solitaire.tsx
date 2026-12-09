import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRest } from '../../stores/data'
import { pentatonic, playNote } from '../../lib/audio'
import { dayKey, fmtClock, hashString, seeded } from '../../lib/time'

// Solitario Nocturno: Klondike clásico bajo un cielo de noche.
// El giro: cada carta que colocas suena como una nota, y cada palo completado enciende su constelación.

interface Card { s: number; r: number; up: boolean }
interface Game { stock: Card[]; waste: Card[]; found: Card[][]; tab: Card[][] }
type Pile = { kind: 'waste' } | { kind: 'found'; i: number } | { kind: 'tab'; i: number; at: number }

const SUITS = ['♠', '♥', '♦', '♣']
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const CONSTELLATIONS = ['Orión', 'Lira', 'Casiopea', 'Osa Mayor']
const red = (c: Card): boolean => c.s === 1 || c.s === 2

function deal(seed: number): Game {
  const rnd = seeded(seed)
  const deck: Card[] = []
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false })
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const tab: Card[][] = []
  for (let i = 0; i < 7; i++) {
    tab.push(deck.splice(0, i + 1))
    tab[i][i].up = true
  }
  return { stock: deck, waste: [], found: [[], [], [], []], tab }
}

const clone = (g: Game): Game => JSON.parse(JSON.stringify(g))

function canFound(g: Game, c: Card): number {
  const f = g.found[c.s]
  return (f.length === 0 && c.r === 1) || (f.length > 0 && f[f.length - 1].r === c.r - 1) ? c.s : -1
}
function canTab(g: Game, c: Card, i: number): boolean {
  const col = g.tab[i]
  if (!col.length) return c.r === 13
  const top = col[col.length - 1]
  return top.up && red(top) !== red(c) && top.r === c.r + 1
}

/** Cartas que se moverían desde un origen. */
function take(g: Game, from: Pile): Card[] {
  if (from.kind === 'waste') return g.waste.length ? [g.waste[g.waste.length - 1]] : []
  if (from.kind === 'found') return g.found[from.i].length ? [g.found[from.i][g.found[from.i].length - 1]] : []
  const col = g.tab[from.i]
  const run = col.slice(from.at)
  if (!run.length || !run[0].up) return []
  for (let k = 1; k < run.length; k++) if (red(run[k]) === red(run[k - 1]) || run[k].r !== run[k - 1].r - 1) return []
  return run
}
function remove(g: Game, from: Pile, n: number): void {
  if (from.kind === 'waste') g.waste.splice(-n, n)
  else if (from.kind === 'found') g.found[from.i].splice(-n, n)
  else {
    g.tab[from.i].splice(-n, n)
    const col = g.tab[from.i]
    if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true
  }
}

export default function Solitaire(): React.JSX.Element {
  const [draw, setDraw] = useState<1 | 3>(1)
  const [daily, setDaily] = useState(true)
  const [seed, setSeed] = useState(() => hashString('sol-' + dayKey()))
  const [g, setG] = useState<Game>(() => deal(seed))
  const [history, setHistory] = useState<Game[]>([])
  const [moves, setMoves] = useState(0)
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [sel, setSel] = useState<Pile | null>(null)
  const [won, setWon] = useState(false)
  const stats = useRest((s) => s.solitaire)
  const dragFrom = useRef<Pile | null>(null)
  const noteStep = useRef(0)

  useEffect(() => {
    if (!start || won) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [start, won])

  const newGame = useCallback(
    (d = daily) => {
      const sd = d ? hashString('sol-' + dayKey()) : Math.floor(Math.random() * 1e9)
      setSeed(sd)
      setG(deal(sd))
      setHistory([])
      setMoves(0)
      setStart(null)
      setWon(false)
      setSel(null)
    },
    [daily]
  )

  const commit = (next: Game, note?: Card): void => {
    setHistory((h) => [...h.slice(-200), g])
    setG(next)
    setMoves((m) => m + 1)
    if (!start) {
      setStart(Date.now())
      const s = useRest.getState()
      s.set({ solitaire: { ...s.solitaire, played: s.solitaire.played + 1 } })
    }
    if (note) playNote(pentatonic(note.r + noteStep.current++ % 3, 196), { gain: 0.08, duration: 0.9 })
    if (next.found.every((f) => f.length === 13)) finish()
  }

  const finish = (): void => {
    setWon(true)
    const secs = Math.round((Date.now() - (start ?? Date.now())) / 1000)
    const s = useRest.getState()
    const sol = s.solitaire
    s.set({
      solitaire: {
        ...sol,
        wins: sol.wins + 1,
        bestTime: sol.bestTime === null ? secs : Math.min(sol.bestTime, secs),
        daily: daily ? { ...sol.daily, [dayKey()]: secs } : sol.daily
      }
    })
    for (let i = 0; i < 12; i++) playNote(pentatonic(i, 262), { delay: i * 0.09, gain: 0.07 })
  }

  const move = (from: Pile, to: Pile): boolean => {
    const cards = take(g, from)
    if (!cards.length) return false
    const first = cards[0]
    if (to.kind === 'found') {
      if (cards.length !== 1 || canFound(g, first) !== to.i) return false
    } else if (to.kind === 'tab') {
      if (from.kind === 'tab' && from.i === to.i) return false
      if (!canTab(g, first, to.i)) return false
    } else return false
    const next = clone(g)
    remove(next, from, cards.length)
    if (to.kind === 'found') next.found[to.i].push({ ...first, up: true })
    else next.tab[to.i].push(...cards.map((c) => ({ ...c, up: true })))
    commit(next, first)
    return true
  }

  /** Doble clic o clic sin selección: intenta la mejor jugada automática. */
  const autoMove = (from: Pile): boolean => {
    const cards = take(g, from)
    if (!cards.length) return false
    if (cards.length === 1 && canFound(g, cards[0]) >= 0) return move(from, { kind: 'found', i: cards[0].s })
    for (let i = 0; i < 7; i++) if (canTab(g, cards[0], i) && !(from.kind === 'tab' && from.i === i) && !(cards[0].r === 13 && from.kind === 'tab' && from.at === 0)) return move(from, { kind: 'tab', i, at: 0 })
    return false
  }

  const clickPile = (p: Pile): void => {
    if (won) return
    if (sel) {
      const target: Pile = p.kind === 'tab' ? { kind: 'tab', i: p.i, at: 0 } : p
      if (!move(sel, target) && !(sel.kind === p.kind && JSON.stringify(sel) === JSON.stringify(p))) {
        setSel(take(g, p).length ? p : null)
        return
      }
      setSel(null)
      return
    }
    if (take(g, p).length) setSel(p)
  }

  const drawStock = (): void => {
    if (won) return
    setSel(null)
    const next = clone(g)
    if (!next.stock.length) {
      if (!next.waste.length) return
      next.stock = next.waste.reverse().map((c) => ({ ...c, up: false }))
      next.waste = []
    } else {
      const n = Math.min(draw, next.stock.length)
      const cards = next.stock.splice(-n, n).reverse()
      next.waste.push(...cards.map((c) => ({ ...c, up: true })))
    }
    commit(next)
  }

  const undo = (): void => {
    if (!history.length || won) return
    setG(history[history.length - 1])
    setHistory((h) => h.slice(0, -1))
    setMoves((m) => m + 1)
    setSel(null)
  }

  const canAuto = !won && g.stock.length === 0 && g.waste.length === 0 && g.tab.every((c) => c.every((x) => x.up))
  const autoComplete = (): void => {
    let cur = clone(g)
    const steps: Game[] = []
    let guard = 0
    while (!cur.found.every((f) => f.length === 13) && guard++ < 60) {
      let moved = false
      for (let i = 0; i < 7 && !moved; i++) {
        const col = cur.tab[i]
        if (!col.length) continue
        const c = col[col.length - 1]
        if (canFound(cur, c) >= 0) {
          cur = clone(cur)
          cur.tab[i].pop()
          cur.found[c.s].push(c)
          steps.push(cur)
          moved = true
        }
      }
      if (!moved) break
    }
    steps.forEach((st, k) =>
      setTimeout(() => {
        setG(st)
        playNote(pentatonic(k % 15, 262), { gain: 0.06 })
        if (k === steps.length - 1 && st.found.every((f) => f.length === 13)) finish()
      }, k * 70)
    )
  }

  const isSel = (p: Pile): boolean => !!sel && JSON.stringify(sel) === JSON.stringify(p)
  const elapsed = start ? (won ? now : now) - start : 0
  const dailyBest = stats.daily[dayKey()]

  const cardEl = (c: Card, p: Pile | null, extra: React.CSSProperties = {}, key?: string | number): React.JSX.Element => (
    <div
      key={key}
      className={`pcard ${c.up ? '' : 'is-down'} ${c.up && red(c) ? 'is-red' : ''} ${p && isSel(p) ? 'is-sel' : ''}`}
      style={extra}
      draggable={!!p && c.up}
      onDragStart={(e) => {
        if (!p) return
        dragFrom.current = p
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (p) clickPile(p)
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        if (p && autoMove(p)) setSel(null)
      }}
    >
      {c.up && (
        <>
          <span className="pcard__corner">
            {RANKS[c.r]}
            <br />
            {SUITS[c.s]}
          </span>
          <span className="pcard__suit">{SUITS[c.s]}</span>
        </>
      )}
    </div>
  )

  const dropProps = (to: Pile): React.HTMLAttributes<HTMLDivElement> => ({
    onDragOver: (e) => e.preventDefault(),
    onDrop: (e) => {
      e.preventDefault()
      if (dragFrom.current) move(dragFrom.current, to)
      dragFrom.current = null
      setSel(null)
    }
  })

  const wasteShown = g.waste.slice(-(draw === 3 ? 3 : 1))

  return (
    <div className="sol" onClick={() => setSel(null)}>
      <div className="sol__bar row row--between">
        <div className="row">
          <button className="btn btn--sm" onClick={() => newGame()}>
            Nueva partida
          </button>
          <button className="btn btn--sm" onClick={undo} disabled={!history.length}>
            ↶ Deshacer
          </button>
          {canAuto && (
            <button className="btn btn--sm btn--primary" onClick={autoComplete}>
              ✨ Completar
            </button>
          )}
        </div>
        <div className="row small">
          <label className="row">
            <input
              type="checkbox"
              checked={daily}
              onChange={(e) => {
                setDaily(e.target.checked)
                newGame(e.target.checked)
              }}
            />
            Partida del día
          </label>
          <select className="select select--sm" value={draw} onChange={(e) => setDraw(Number(e.target.value) as 1 | 3)}>
            <option value={1}>Robar 1</option>
            <option value={3}>Robar 3</option>
          </select>
          <span className="muted">
            ⏱ {fmtClock(elapsed)} · {moves} jugadas · 🏆 {stats.wins}
          </span>
        </div>
      </div>
      <div className="sol__table">
        <div className="sol__top">
          <div className="pslot pslot--stock" onClick={(e) => (e.stopPropagation(), drawStock())}>
            {g.stock.length ? cardEl(g.stock[g.stock.length - 1], null) : <span className="pslot__icon">↻</span>}
            {g.stock.length > 0 && <span className="pslot__count">{g.stock.length}</span>}
          </div>
          <div className="pslot pslot--waste">
            {wasteShown.map((c, k) => cardEl(c, k === wasteShown.length - 1 ? { kind: 'waste' } : null, { position: 'absolute', left: k * 18, top: 0 }, `${c.s}-${c.r}`))}
          </div>
          <div className="sol__gap" />
          {g.found.map((f, i) => (
            <div key={i} className={`pslot pslot--found ${f.length === 13 ? 'is-done' : ''}`} {...dropProps({ kind: 'found', i })} onClick={(e) => (e.stopPropagation(), clickPile({ kind: 'found', i }))}>
              {f.length ? cardEl(f[f.length - 1], { kind: 'found', i }) : <span className="pslot__icon">{SUITS[i]}</span>}
              <span className="pslot__label">{f.length === 13 ? `✦ ${CONSTELLATIONS[i]}` : CONSTELLATIONS[i]}</span>
            </div>
          ))}
        </div>
        <div className="sol__cols">
          {g.tab.map((col, i) => {
            let y = 0
            return (
              <div key={i} className="pcol" {...dropProps({ kind: 'tab', i, at: 0 })} onClick={(e) => (e.stopPropagation(), (sel || !col.length) && clickPile({ kind: 'tab', i, at: col.length }))}>
                {col.map((c, k) => {
                  const top = y
                  y += c.up ? 28 : 12
                  return cardEl(c, c.up ? { kind: 'tab', i, at: k } : null, { position: 'absolute', top, left: 0 }, `${c.s}-${c.r}`)
                })}
              </div>
            )
          })}
        </div>
        <Stars found={g.found} />
        {won && (
          <div className="sol__win">
            <h3>¡Cielo completo! ✨</h3>
            <p>
              {fmtClock(elapsed)} · {moves} jugadas{daily && dailyBest ? ' · partida del día resuelta' : ''}
            </p>
            <button className="btn btn--primary" onClick={() => newGame()}>
              Otra partida
            </button>
          </div>
        )}
      </div>
      <p className="muted small">Clic para elegir y clic en el destino · doble clic manda la carta a su lugar · también puedes arrastrar.</p>
    </div>
  )
}

/** Estrellas de fondo: se encienden a medida que llenas las fundaciones. */
function Stars({ found }: { found: Card[][] }): React.JSX.Element {
  const stars = useMemo(() => {
    const rnd = seeded(7)
    return Array.from({ length: 52 }, (_, i) => ({ x: rnd() * 100, y: 55 + rnd() * 45, s: i % 4, r: Math.floor(i / 4) + 1, size: 1 + rnd() * 2 }))
  }, [])
  return (
    <div className="sol__stars" aria-hidden>
      {stars.map((st, i) => (
        <span key={i} className={`star ${found[st.s].length >= st.r ? 'is-lit' : ''}`} style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.size, height: st.size }} />
      ))}
    </div>
  )
}
