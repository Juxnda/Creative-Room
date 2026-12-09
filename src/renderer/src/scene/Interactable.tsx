import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import type { Mesh, MeshStandardMaterial } from 'three'
import type { RoomObject } from '../objectRegistry'
import { useRoom } from '../stores/useRoom'

// Objeto provisional clicable. Cuando llegue room.glb, cada pieza del modelo
// usará esta misma lógica de hover y clic, identificada por su nombre en Blender.
export function Interactable({ object }: { object: RoomObject }): React.JSX.Element {
  const mesh = useRef<Mesh>(null)
  const hovered = useRoom((s) => s.hovered === object.id)
  const setHovered = useRoom((s) => s.setHovered)
  const open = useRoom((s) => s.open)
  const { position, size, color } = object.placeholder

  useFrame((_, delta) => {
    const material = mesh.current?.material as MeshStandardMaterial | undefined
    if (!material) return
    const target = hovered ? 0.35 : 0
    material.emissiveIntensity += (target - material.emissiveIntensity) * Math.min(1, delta * 10)
  })

  return (
    <group position={position}>
      <RoundedBox
        ref={mesh}
        args={size}
        radius={Math.min(...size) * 0.15}
        smoothness={3}
        castShadow
        receiveShadow
        name={object.id}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(object.id)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHovered(null)
          document.body.style.cursor = 'default'
        }}
        onClick={(e) => {
          e.stopPropagation()
          open(object.id)
        }}
      >
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0} roughness={0.7} />
      </RoundedBox>
      {hovered && (
        <Html center position={[0, size[1] / 2 + 0.2, 0]} style={{ pointerEvents: 'none' }}>
          <div className="hover-label">{object.label}</div>
        </Html>
      )}
    </group>
  )
}
