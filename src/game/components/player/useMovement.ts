// game/components/player/useMovement.ts
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import * as THREE from 'three'
import { PlayerController, type PlayerAction } from '../../controllers/player.controller'
import { playerState } from '../../store/playerState'

export function useMovement(groupRef: React.RefObject<THREE.Group>) {
  const isMovingRef = useRef(false)
  const getKeys = useKeyboardControls<PlayerAction>()[1]
  const controller = useRef(new PlayerController(playerState)).current
  const { camera } = useThree()

  // Vectores reutilizados cada frame para no generar basura (garbage collection)
  const camRight = useRef(new THREE.Vector3())
  const camUp = useRef(new THREE.Vector3())
  const camForward = useRef(new THREE.Vector3())
  const direction = useRef(new THREE.Vector3())

  useFrame((_, delta) => {
    const keys = getKeys()

    // Extrae los ejes reales de la cámara desde su matriz mundial
    // (columna X = derecha, columna Z = "atrás" porque la cámara mira hacia -Z local)
    camera.matrixWorld.extractBasis(camRight.current, camUp.current, camForward.current)
    camForward.current.negate() // invertimos: queremos "hacia dónde mira", no "hacia atrás"

    // Aplanamos al piso — no queremos que mirar hacia arriba/abajo afecte el movimiento
    camRight.current.y = 0
    camForward.current.y = 0
    camRight.current.normalize()
    camForward.current.normalize()

    // Combinamos el input con los ejes de la cámara -> dirección real en espacio mundo
    direction.current.set(0, 0, 0)
    if (keys.forward) direction.current.add(camForward.current)
    if (keys.backward) direction.current.sub(camForward.current)
    if (keys.right) direction.current.add(camRight.current)
    if (keys.left) direction.current.sub(camRight.current)
    if (direction.current.lengthSq() > 0) direction.current.normalize()

    controller.update(delta, direction.current)
    groupRef.current?.position.copy(playerState.position)
    isMovingRef.current = direction.current.lengthSq() > 0
  }, -1) // corre antes que Camera (prioridad default 0): la cámara debe leer la posición YA actualizada de este frame, no la del frame anterior

  return { isMovingRef, velocity: controller.velocity }
}
