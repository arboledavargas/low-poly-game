// game/components/city/StreetPainter.tsx
// Superficie continua de asfalto: une los polígonos de los segmentos publicados por
// StreetArchitect (StreetGeometrizer) y los dibuja como relleno gris. Es la carpeta
// sobre la que más adelante se pintarán marcas; la geometría se deriva SIEMPRE del
// blackboard, nunca se calcula aquí.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { StreetGeometrizer } from '../../../services/geometry/streetGeometrizer.ts'
import { PREVIEW_Y, shapeFromPoints } from './shapeUtils.ts'

// Debajo de cuadras y lotes (ellos usan polygonOffset -2/-4): el asfalto no debe
// tapar nada que se pinte encima.
const asphaltMaterial = (
  <meshBasicMaterial
    color="#555555"
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={-1}
    polygonOffsetUnits={-1}
  />
)

export function StreetPainter() {
  const { streetSegments } = useSnapshot(cityBlackboard)

  // La unión robusta es cara: solo se recalcula si cambia el slice de segmentos.
  const surface = useMemo(() => new StreetGeometrizer().geometrize(streetSegments), [streetSegments])

  return (
    <group>
      {surface.map((poly, i) => (
        <mesh key={i} position={[0, PREVIEW_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[shapeFromPoints(poly.points)]} />
          {asphaltMaterial}
        </mesh>
      ))}
    </group>
  )
}
