// game/components/player/PlayerModel.tsx
import { forwardRef, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { rigidParts, limbs } from './bodyParts.config'
import { toonGradientMap } from '../../materials/toonMaterial'

export interface PlayerModelHandle {
  limbRefs: Record<string, React.RefObject<THREE.Group>>
}

export const PlayerModel = forwardRef<PlayerModelHandle>((_, ref) => {
  // Un ref de group por cada extremidad — es el "pivote" que vamos a rotar
  const armLeft = useRef<THREE.Group>(null!)
  const armRight = useRef<THREE.Group>(null!)
  const legLeft = useRef<THREE.Group>(null!)
  const legRight = useRef<THREE.Group>(null!)

  const limbRefs: Record<string, React.RefObject<THREE.Group>> = {
    armLeft, armRight, legLeft, legRight,
  }

  useImperativeHandle(ref, () => ({ limbRefs }), [])

  return (
    <group name="player-model">
      {rigidParts.map((part) => (
        <mesh key={part.name} position={part.position} castShadow>
          <boxGeometry args={part.size} />
          <meshToonMaterial color={part.color} gradientMap={toonGradientMap} />
        </mesh>
      ))}

      {limbs.map((limb) => (
        <group key={limb.name} ref={limbRefs[limb.name]} position={limb.pivotPosition}>
          {/* el mesh se desplaza hacia abajo DENTRO del group, así el group rota desde la articulación */}
          <mesh position={[0, limb.meshOffsetY, 0]} castShadow>
            <boxGeometry args={limb.size} />
            <meshToonMaterial color={limb.color} gradientMap={toonGradientMap} />
          </mesh>
        </group>
      ))}
    </group>
  )
})
PlayerModel.displayName = 'PlayerModel'
