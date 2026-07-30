import { useCallback, useRef } from 'react'
import * as THREE from 'three'
import { PlayerModel, type PlayerModelHandle } from './PlayerModel'
import { useFacingRotation } from './useFacingRotation'
import { useMovement } from './useMovement'
import { useWalkCycle } from './useWalkCycle'

interface PlayerProps {
  // callback ref: se dispara en el commit del propio <group>, a diferencia de un
  // useRef externo leído desde un useEffect afuera del Canvas (llega tarde o nunca)
  onGroupReady?: (group: THREE.Group | null) => void
}

export function Player({ onGroupReady }: PlayerProps = {}) {
  const groupRef = useRef<THREE.Group>(null!)
  const modelRef = useRef<PlayerModelHandle>(null!)

  const { isMovingRef, velocity } = useMovement(groupRef)
  useWalkCycle(modelRef, isMovingRef)
  useFacingRotation(groupRef, velocity)

  const setGroupRef = useCallback((node: THREE.Group | null) => {
    groupRef.current = node!
    onGroupReady?.(node)
  }, [onGroupReady])

  return (
    <group ref={setGroupRef}>
      <PlayerModel ref={modelRef} />
    </group>
  )
}
