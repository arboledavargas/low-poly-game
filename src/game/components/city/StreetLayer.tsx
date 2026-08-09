// game/components/city/StreetLayer.tsx
// Capa 3D de las calles geometrizadas (gris claro, opaco). Consume el blackboard
// (fuente de verdad): aquí se dibuja exactamente lo que el StreetArchitect publicó.

import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { PREVIEW_Y, shapeFromPoints } from './shapeUtils.ts'

// polygonOffset negativo "trae" la capa hacia la cámara en el depth test.
// calles = capa base (0): las cuadras y lotes se dibujan adelante.
const streetMaterial = (
  <meshBasicMaterial
    color="#aaaaaa"
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={0}
    polygonOffsetUnits={0}
  />
)

export function StreetLayer() {
  const { streets } = useSnapshot(cityBlackboard)

  return (
    <group>
      {streets.map((street, si) => (
        <mesh key={`s${si}`} position={[0, PREVIEW_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[shapeFromPoints(street)]} />
          {streetMaterial}
        </mesh>
      ))}
    </group>
  )
}