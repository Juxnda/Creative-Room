import { useEffect, useMemo } from 'react'
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three'
import { useRest, useTasks } from '../stores/data'
import { fmtClock } from '../lib/time'
import { PHASE_LABEL } from '../modules/rest/pomodoro'

// Pantalla del monitor 3D: muestra la tarea actual y el pomodoro en curso.
const W = 620
const H = 370
const PHASE_COLOR = { idle: '#8f86c9', work: '#ff8a6b', short: '#7fd6b2', long: '#7fb8ff' } as const

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = test
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'
  }
  return lines
}

export function MonitorScreen({ screen }: { screen: Object3D }): null {
  const { canvas, mesh, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    const mesh = new Mesh(new PlaneGeometry(0.6, 0.358), new MeshBasicMaterial({ map: texture, toneMapped: false }))
    mesh.position.z = 0.0025
    mesh.name = 'monitor_overlay'
    mesh.visible = false
    return { canvas, mesh, texture }
  }, [])

  useEffect(() => {
    screen.add(mesh)
    // la pantalla extra no debe robar los clics del monitor: los clics siguen abriendo el módulo
    mesh.raycast = () => undefined
    const ctx = canvas.getContext('2d')!
    let lastKey = ''
    const draw = (): void => {
      const rest = useRest.getState()
      const tasks = useTasks.getState()
      const task = tasks.tasks.find((t) => t.id === tasks.currentId)
      const left = rest.phase === 'idle' ? 0 : (rest.pausedLeft ?? Math.max(0, rest.endsAt - Date.now()))
      const show = !!task || rest.phase !== 'idle'
      mesh.visible = show
      if (!show) return
      const key = `${task?.title}|${rest.phase}|${Math.ceil(left / 1000)}|${rest.pausedLeft !== null}`
      if (key === lastKey) return
      lastKey = key
      const g = ctx.createLinearGradient(0, 0, W, H)
      g.addColorStop(0, '#1d1838')
      g.addColorStop(1, '#2d2350')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      const color = PHASE_COLOR[rest.phase]
      ctx.fillStyle = color
      ctx.fillRect(0, 0, W, 10)
      ctx.font = '600 26px "Segoe UI", sans-serif'
      ctx.fillStyle = '#a9a3c9'
      ctx.fillText(task ? 'TAREA ACTUAL' : 'CREATIVE ROOM', 36, 62)
      ctx.font = '700 44px "Segoe UI", sans-serif'
      ctx.fillStyle = '#f5f1ff'
      const lines = wrap(ctx, task?.title ?? 'Sin tarea elegida', W - 72, 2)
      lines.forEach((l, i) => ctx.fillText(l, 36, 120 + i * 52))
      if (rest.phase !== 'idle') {
        ctx.font = '600 28px "Segoe UI", sans-serif'
        ctx.fillStyle = color
        ctx.fillText(`${PHASE_LABEL[rest.phase]}${rest.pausedLeft !== null ? ' · en pausa' : ''}`, 36, 300)
        ctx.font = '700 64px "Segoe UI", sans-serif'
        ctx.textAlign = 'right'
        ctx.fillStyle = '#f5f1ff'
        ctx.fillText(fmtClock(left), W - 36, 318)
        ctx.textAlign = 'left'
      }
      texture.needsUpdate = true
    }
    draw()
    const id = setInterval(draw, 500)
    return () => {
      clearInterval(id)
      screen.remove(mesh)
    }
  }, [canvas, mesh, screen, texture])

  return null
}
