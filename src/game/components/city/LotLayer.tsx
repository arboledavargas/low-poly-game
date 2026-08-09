// game/components/city/LotLayer.tsx
// Capa 3D de los lotes parcelados por HousingArchitect (amarillo translúcido),
// cada uno con su contorno negro que delimita la casa. Consume el blackboard.

import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { PREVIEW_Y, linePoints, shapeFromPoints } from './shapeUtils.ts'

// Encima de la capa de cuadras (polygonOffset -4).
const lotMaterial = (
  <meshBasicMaterial
    color="#ffcc33"
    transparent
    opacity={0.55}
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={-4}
    polygonOffsetUnits={-4}
  />
)

const outlineMaterial = <lineBasicMaterial color="#000000" />
const OUTLINE_Y = PREVIEW_Y + 0.125 // encima del relleno del lote (+0.1), sin z-fight

export function LotLayer() {
  const { lots } = useSnapshot(cityBlackboard)

  return (
    <group>
      {lots.map((lot) => (
        <group key={lot.lotId}>
          <mesh position={[0, PREVIEW_Y + 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <shapeGeometry args={[shapeFromPoints(lot.polygon)]} />
            {lotMaterial}
          </mesh>
          <lineLoop>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[linePoints(lot.polygon, OUTLINE_Y), 3]}
              />
            </bufferGeometry>
            {outlineMaterial}
          </lineLoop>
        </group>
      ))}
    </group>
  )
}