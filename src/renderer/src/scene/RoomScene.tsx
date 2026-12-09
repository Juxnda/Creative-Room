import { Canvas } from '@react-three/fiber'
import { ContactShadows, OrbitControls, OrthographicCamera } from '@react-three/drei'
import { ROOM_OBJECTS } from '../objectRegistry'
import { useRoom } from '../stores/useRoom'
import { Interactable } from './Interactable'

const ROOM = 4 // metros
const WALL_H = 2.6
const WALL_T = 0.12

// Escena provisional de la fase 0: el cascarón de la habitación y un bloque por objeto.
// Se reemplaza por room.glb cuando el modelo de Blender esté listo.
export function RoomScene(): React.JSX.Element {
  const close = useRoom((s) => s.close)

  return (
    <Canvas shadows dpr={[1, 2]} onPointerMissed={close}>
      <color attach="background" args={['#1c1a33']} />
      <OrthographicCamera makeDefault position={[-7, 6.5, 7]} zoom={110} near={0.1} far={100} />
      <OrbitControls
        target={[0, 0.9, 0]}
        enablePan={false}
        minZoom={80}
        maxZoom={220}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 3}
        minAzimuthAngle={-Math.PI / 4 - 0.45}
        maxAzimuthAngle={-Math.PI / 4 + 0.45}
      />

      <ambientLight intensity={0.35} color="#8a86ff" />
      <directionalLight
        position={[-3, 6, 4]}
        intensity={1.1}
        color="#ffe3c2"
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <pointLight position={[-0.05, 1.1, -1.6]} intensity={4} distance={4} color="#ffb85c" />

      {/* Piso */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM, ROOM]} />
        <meshStandardMaterial color="#b07a52" roughness={0.8} />
      </mesh>
      {/* Pared del fondo */}
      <mesh position={[0, WALL_H / 2, -ROOM / 2 - WALL_T / 2]} receiveShadow>
        <boxGeometry args={[ROOM + WALL_T * 2, WALL_H, WALL_T]} />
        <meshStandardMaterial color="#d9d2ea" roughness={0.95} />
      </mesh>
      {/* Pared derecha */}
      <mesh position={[ROOM / 2 + WALL_T / 2, WALL_H / 2, 0]} receiveShadow>
        <boxGeometry args={[WALL_T, WALL_H, ROOM]} />
        <meshStandardMaterial color="#cfc7e3" roughness={0.95} />
      </mesh>

      {ROOM_OBJECTS.map((o) => (
        <Interactable key={o.id} object={o} />
      ))}

      <ContactShadows position={[0, 0.001, 0]} scale={ROOM} blur={2.5} opacity={0.45} far={2} />
    </Canvas>
  )
}
