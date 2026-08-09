// game/components/city/StreetLineLayer.tsx
// Red vial como líneas en el minimapa/preview: dibuja el eje (centerline) de cada
// segmento topológico publicado por StreetArchitect. Usa <Line> de drei (Line2), que
// permite grosor real en píxeles — el <line> de three fija 1px y es invisible sobre
// una ciudad de kilómetros. Respeta el mismo espejo Z (z→-z) de las capas de relleno.

import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { cityBlackboard } from '../../../services/city/index.ts'
import { STREET_LINE_Y } from './shapeUtils.ts'
import type { Point2D } from '../../../services/geometry/types.ts'

export function StreetLineLayer() {
  const { streetSegments } = useSnapshot(cityBlackboard)

  return (
    <group>
      {streetSegments.map((seg) => (
        <Line
          key={seg.id}
          points={seg.centerline.map((p: Point2D) => new THREE.Vector3(p.x, STREET_LINE_Y, -p.z))}
          color="#ffdd33"
          lineWidth={2}
          transparent
          opacity={0.85}
        />
      ))}
    </group>
  )
}