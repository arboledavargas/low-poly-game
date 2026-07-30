// game/components/player/useWalkCycle.ts
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { limbs } from './bodyParts.config'
import type { PlayerModelHandle } from './PlayerModel'

const SWING_SPEED = 8
const SWING_AMPLITUDE = 0.6

export function useWalkCycle(
  modelRef: React.RefObject<PlayerModelHandle>,
  isMovingRef: React.MutableRefObject<boolean>
) {
  const walkTime = useRef(0)

  useFrame((_, delta) => {
    const model = modelRef.current
    if (!model) return // el modelo aún no montó sus refs, no hay nada que animar

    if (isMovingRef.current) {
      walkTime.current += delta * SWING_SPEED
    } else {
      walkTime.current = THREE.MathUtils.lerp(
        walkTime.current,
        Math.round(walkTime.current / Math.PI) * Math.PI,
        0.1
      )
    }

    for (const limb of limbs) {
      const ref = model.limbRefs[limb.name]?.current
      if (!ref) continue
      ref.rotation.x = Math.sin(walkTime.current) * SWING_AMPLITUDE * limb.swingPhase
    }
  })
}
