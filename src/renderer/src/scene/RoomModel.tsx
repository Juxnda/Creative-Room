import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import { Color, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, type Object3D } from 'three'
import { isObjectId, type ObjectId } from '../objectRegistry'
import { useRoom } from '../stores/useRoom'
import { useHabits } from '../stores/data'
import { BakedMaterial } from './BakedMaterial'
import { MonitorScreen } from './MonitorScreen'
import { plantHealth } from '../modules/habits/HabitsModule'
import { describe, useWeather } from '../modules/weather/weather'

const MODEL = '/models/room.glb'
const DRACO = '/draco/'
// piezas que no se hornean: el vidrio es transparente y la vista exterior cambia de color con el modo
const UNBAKED = new Set(['win_glass', 'win_outside'])
// color del exterior según el cielo real (si hay ciudad elegida) y el modo día/noche
type Sky = ReturnType<typeof describe>['sky']
const SKY: Record<Sky, { night: Color; day: Color }> = {
  clear: { night: new Color('#2c3d7a'), day: new Color('#9fd3e6') },
  cloudy: { night: new Color('#2a3052'), day: new Color('#aab5c0') },
  rain: { night: new Color('#222a42'), day: new Color('#7f8ea0') },
  storm: { night: new Color('#1a1e30'), day: new Color('#5d6578') },
  snow: { night: new Color('#4a5a82'), day: new Color('#e2e9f0') },
  fog: { night: new Color('#383f5e'), day: new Color('#c6cbd0') }
}

/** Busca el objeto interactivo (obj_*) al que pertenece una pieza del modelo. */
export function findObjectId(o: Object3D | null): ObjectId | null {
  let p: Object3D | null = o
  while (p) {
    if (isObjectId(p.name)) return p.name
    p = p.parent
  }
  return null
}

export function RoomModel({ onReady }: { onReady?: (root: Object3D) => void }): React.JSX.Element {
  const { scene } = useGLTF(MODEL, DRACO)
  const meshes = useMemo(() => {
    const list: Mesh[] = []
    scene.traverse((o) => {
      if ((o as Mesh).isMesh) list.push(o as Mesh)
    })
    return list
  }, [scene])
  const baked = meshes.filter((m) => !UNBAKED.has(m.name))
  const urls = baked.flatMap((m) => [`/lightmaps/${m.name}_night.webp`, `/lightmaps/${m.name}_day.webp`])
  const textures = useTexture(urls)

  const setHovered = useRoom((s) => s.setHovered)
  const open = useRoom((s) => s.open)
  const toggleMode = useRoom((s) => s.toggleMode)

  // materiales por pieza y agrupados por objeto interactivo
  const { byObject, all, outside } = useMemo(() => {
    const byObject = new Map<ObjectId, BakedMaterial[]>()
    const all: BakedMaterial[] = []
    let outside: MeshBasicMaterial | null = null
    baked.forEach((m, i) => {
      const mat = new BakedMaterial(textures[i * 2], textures[i * 2 + 1])
      m.material = mat
      all.push(mat)
      const id = findObjectId(m)
      if (id) byObject.set(id, [...(byObject.get(id) ?? []), mat])
    })
    for (const m of meshes) {
      if (m.name === 'win_glass') {
        m.material = new MeshPhysicalMaterial({ color: '#cfe3f5', transparent: true, opacity: 0.18, roughness: 0.05 })
      } else if (m.name === 'win_outside') {
        outside = new MeshBasicMaterial({ color: SKY.clear.night.clone() })
        m.material = outside
      }
    }
    return { byObject, all, outside: outside as MeshBasicMaterial | null }
  }, [baked, meshes, textures])

  useEffect(() => onReady?.(scene), [scene, onReady])

  const plant = useMemo(() => scene.getObjectByName('obj_planta') ?? null, [scene])
  const screen = useMemo(() => scene.getObjectByName('monitor_screen') ?? null, [scene])
  const habits = useHabits((s) => s.habits)
  const health = useMemo(() => plantHealth(habits), [habits])
  const weather = useWeather((s) => s.data)
  const sky: Sky = weather ? describe(weather.code).sky : 'clear'

  const mixRef = useRef(0)
  const growRef = useRef(health)
  const skyColor = useRef({ night: SKY.clear.night.clone(), day: SKY.clear.day.clone() })
  const hoverRef = useRef(new Map<ObjectId, number>())
  useFrame((_, delta) => {
    const { mode, hovered } = useRoom.getState()
    const k = Math.min(1, delta * 2.2)
    mixRef.current += ((mode === 'day' ? 1 : 0) - mixRef.current) * k
    for (const mat of all) mat.uniforms.uMix.value = mixRef.current
    if (outside) {
      skyColor.current.night.lerp(SKY[sky].night, k * 0.5)
      skyColor.current.day.lerp(SKY[sky].day, k * 0.5)
      outside.color.lerpColors(skyColor.current.night, skyColor.current.day, mixRef.current)
    }
    // la planta crece o se marchita con tus hábitos
    if (plant) {
      growRef.current += (health - growRef.current) * Math.min(1, delta * 1.5)
      const g = growRef.current
      plant.scale.set(0.9 + 0.14 * g, 0.78 + 0.3 * g, 0.9 + 0.14 * g)
      const wilt = Math.max(0, Math.min(0.75, (0.6 - g) * 2.2))
      for (const mat of byObject.get('obj_planta') ?? []) mat.uniforms.uWilt.value = wilt
    }
    const hk = Math.min(1, delta * 10)
    byObject.forEach((mats, id) => {
      const cur = hoverRef.current.get(id) ?? 0
      const next = cur + ((hovered === id ? 1 : 0) - cur) * hk
      hoverRef.current.set(id, next)
      for (const mat of mats) mat.uniforms.uHover.value = next
    })
  })

  const onMove = (e: ThreeEvent<PointerEvent>): void => {
    e.stopPropagation()
    const id = findObjectId(e.object)
    setHovered(id)
    document.body.style.cursor = id ? 'pointer' : 'default'
  }
  const onOut = (): void => {
    setHovered(null)
    document.body.style.cursor = 'default'
  }
  const onClick = (e: ThreeEvent<MouseEvent>): void => {
    const id = findObjectId(e.object)
    if (!id) return
    e.stopPropagation()
    if (id === 'obj_lampara') toggleMode()
    open(id)
  }

  return (
    <>
      <primitive object={scene} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />
      {screen && <MonitorScreen screen={screen} />}
    </>
  )
}

useGLTF.preload(MODEL, DRACO)
