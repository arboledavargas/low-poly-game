// game/components/effects/ToonEffects.tsx
import { EffectComposer, Outline } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import type * as THREE from 'three'

const BLACK = 0x000000

export function ToonEffects({ selection }: { selection: THREE.Object3D[] }) {
  return (
    <EffectComposer autoClear={false}>
      <Outline
        selection={selection}
        blendFunction={BlendFunction.ALPHA}
        edgeStrength={4}
        visibleEdgeColor={BLACK}
        hiddenEdgeColor={BLACK}
        blur={false}
        width={1000}
      />
    </EffectComposer>
  )
}
