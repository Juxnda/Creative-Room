import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, OrthographicCamera, useProgress } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { Box3, Color, Vector3, type Object3D, type OrthographicCamera as OrthoCam } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import gsap from 'gsap'
import { useRoom } from '../stores/useRoom'
import { RoomModel } from './RoomModel'
import { panelWidth } from '../ui/Panel'
import { onFrameRendered } from '../lib/capture'

// Cámara isométrica: la misma posición y dirección que la cámara de Blender (Camera_Iso).
const CAM_POS = new Vector3(-9.5, 8.6, 9.5)
const HOME_TARGET = new Vector3(0.2, 1.0, -0.2)
const VIEW_SIZE = 8.6 // metros visibles en el lado más corto de la ventana
const BG = { night: new Color('#1d1a3a'), day: new Color('#bdb8d2') }
// las transiciones siguen el reloj real aunque un cuadro tarde (p. ej. al cargar texturas)
gsap.ticker.lagSmoothing(0)

function CameraRig({ root }: { root: Object3D | null }): React.JSX.Element {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera, size } = useThree()
  const active = useRoom((s) => s.active)
  const baseZoom = Math.min(size.width, size.height) / VIEW_SIZE

  useEffect(() => {
    const cam = camera as OrthoCam
    const ctl = controls.current
    if (!ctl) return
    let target = HOME_TARGET.clone()
    let zoom = baseZoom
    const obj = active && active !== 'ajustes' ? root?.getObjectByName(active) : null
    const pw = panelWidth(active, size.width)
    const free = Math.max(240, size.width - pw)
    if (obj) {
      const box = new Box3().setFromObject(obj)
      target = box.getCenter(new Vector3())
      const extent = box.getSize(new Vector3()).length()
      const fit = Math.min(free, size.height) / (extent * 2.4)
      zoom = Math.min(baseZoom * 3.2, Math.max(baseZoom * 1.2, fit))
    }
    // correr la vista para que el objeto quede centrado en el espacio libre a la izquierda del panel
    if (active && pw < size.width) {
      const fwd = HOME_TARGET.clone().sub(CAM_POS).normalize()
      const right = fwd.cross(new Vector3(0, 1, 0)).normalize()
      target.add(right.multiplyScalar(pw / 2 / zoom))
    }
    const offset = CAM_POS.clone().sub(HOME_TARGET)
    const state = { tx: ctl.target.x, ty: ctl.target.y, tz: ctl.target.z, zoom: cam.zoom }
    const tween = gsap.to(state, {
      tx: target.x, ty: target.y, tz: target.z, zoom, duration: 0.8, ease: 'power2.inOut',
      onUpdate: () => {
        ctl.target.set(state.tx, state.ty, state.tz)
        cam.position.copy(ctl.target).add(offset)
        cam.zoom = state.zoom
        cam.updateProjectionMatrix()
        ctl.update()
      }
    })
    return () => {
      tween.kill()
    }
  }, [active, baseZoom, camera, root, size.height, size.width])

  // después de cada cuadro (y del bloom) se puede leer el lienzo para una captura
  useFrame(({ gl }) => onFrameRendered(gl.domElement), 2)

  return (
    <>
      <OrthographicCamera makeDefault position={CAM_POS.toArray()} zoom={baseZoom} near={0.1} far={60} />
      <OrbitControls
        ref={controls}
        target={HOME_TARGET.toArray()}
        enablePan={false}
        enableDamping={false}
        enableRotate={!active}
        enableZoom={!active}
        minZoom={baseZoom * 0.8}
        maxZoom={baseZoom * 3.2}
        minPolarAngle={Math.PI / 4.2}
        maxPolarAngle={Math.PI / 2.9}
        minAzimuthAngle={-Math.PI / 4 - 0.4}
        maxAzimuthAngle={-Math.PI / 4 + 0.4}
      />
    </>
  )
}

function Background(): React.JSX.Element {
  const { scene } = useThree()
  const mode = useRoom((s) => s.mode)
  useEffect(() => {
    if (!(scene.background instanceof Color)) scene.background = BG.night.clone()
    const bg = scene.background as Color
    const from = bg.clone()
    const state = { t: 0 }
    const tween = gsap.to(state, {
      t: 1, duration: 1.2, ease: 'power2.inOut',
      onUpdate: () => bg.lerpColors(from, BG[mode], state.t)
    })
    return () => {
      tween.kill()
    }
  }, [mode, scene])
  return <></>
}

/** Aviso de carga fuera del canvas: se oculta cuando el modelo y sus mapas terminaron de cargar. */
export function LoadingOverlay(): React.JSX.Element | null {
  const { active, progress } = useProgress()
  if (!active) return null
  return <div className="loading loading--overlay">Preparando la habitación… {Math.round(progress)}%</div>
}

export function RoomScene(): React.JSX.Element {
  const close = useRoom((s) => s.close)
  const [root, setRoot] = useState<Object3D | null>(null)

  return (
    // flat: los mapas ya traen el tono de color aplicado, así que no se vuelve a aplicar
    <Canvas flat dpr={[1, 2]} onPointerMissed={() => !useRoom.getState().focusMode && close()} gl={{ antialias: true }}>
      <Background />
      <CameraRig root={root} />
      <Suspense fallback={null}>
        <RoomModel onReady={setRoot} />
        {/* sombras de contacto en tiempo real: siguen a los muebles en el modo editor */}
        <ContactShadows position={[0, 0.03, 0]} scale={5.2} resolution={1024} blur={2.4} far={1.2} opacity={0.55} color="#1a1530" frames={1} />
      </Suspense>
      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.2} intensity={0.55} />
      </EffectComposer>
    </Canvas>
  )
}
