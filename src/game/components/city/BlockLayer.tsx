// game/components/city/BlockLayer.tsx
// Capa 3D de las cuadras construibles (verde, con el inset del blockExtracter).
// Consume el blackboard (fuente de verdad): dibuja lo que el BlockArchitect publicó.

import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { PREVIEW_Y, shapeFromPoints } from './shapeUtils.ts'

// Encima de la capa de calles (polygonOffset -2).
const blockMaterial = (
  <meshBasicMaterial
    color="#00cc66"
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={-2}
    polygonOffsetUnits={-2}
  />
)

export function BlockLayer() {
  const { blocks } = useSnapshot(cityBlackboard)

  return (
    <group>
      {blocks.map((block) => (
        <mesh key={block.blockId} position={[0, PREVIEW_Y + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[shapeFromPoints(block.polygon)]} />
          {blockMaterial}
        </mesh>
      ))}
    </group>
  )
}