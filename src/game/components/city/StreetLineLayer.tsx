// game/components/city/StreetLineLayer.tsx
// Red vial como líneas en el preview: dibuja el eje (centerline) de cada segmento
// topológico drapeado sobre la montaña (cada vértice sigue la pendiente del DEM).
// Usa <Line> de drei (Line2), que permite grosor real en píxeles.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import { Line } from '@react-three/drei'
import { cityBlackboard } from '../../../services/city/index.ts'
import { STREET_LINE_LIFT } from './shapeUtils.ts'
import { drapeLine } from '../../../services/terrain/drape.ts'
import { useGameSurface } from './useGameSurface.ts'
import type { Point2D } from '../../../services/geometry/types.ts'

export function StreetLineLayer() {
  const { streetSegments } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  const lines = useMemo(() => {
    if (!gameSurface) return []
    const { surface: surf, baseY } = gameSurface
    return streetSegments.map((seg) => ({
      id: seg.id,
      points: drapeLine(seg.centerline as readonly Point2D[], surf, {
        baseY,
        lift: STREET_LINE_LIFT,
      }),
    }))
  }, [streetSegments, gameSurface])

  return (
    <group>
      {lines.map((line) => (
        <Line
          key={line.id}
          points={line.points}
          color="#ffdd33"
          lineWidth={2}
          transparent
          opacity={0.85}
        />
      ))}
    </group>
  )
}