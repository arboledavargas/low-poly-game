// game/components/player/useFacingRotation.ts
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { playerState } from '../../store/playerState'

const ROTATION_SPEED = 10 // qué tan rápido gira hacia la nueva dirección

export function useFacingRotation(
  groupRef: React.RefObject<THREE.Group>,
  velocity: THREE.Vector3
) {
  const currentAngle = useRef(0)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return

    // Si no se está moviendo, no hay dirección hacia la cual rotar — se queda mirando igual
    if (velocity.lengthSq() < 0.0001) return

    // atan2(x, z) da el ángulo en Y hacia donde apunta el vector de movimiento
    const targetAngle = Math.atan2(velocity.x, velocity.z)

    // Interpolación angular por el camino más corto (evita el salto de 179° a -179°)
    currentAngle.current = lerpAngle(currentAngle.current, targetAngle, 1 - Math.exp(-ROTATION_SPEED * delta))

    group.rotation.y = currentAngle.current
    playerState.facingAngle = currentAngle.current
  }, -1) // misma fase que useMovement (corre antes que la cámara, que lee facingAngle)
}

// Interpola entre dos ángulos tomando siempre el camino más corto
function lerpAngle(from: number, to: number, t: number): number {
  let diff = to - from
  // Normaliza la diferencia al rango [-PI, PI]
  diff = ((diff + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return from + diff * t
}
