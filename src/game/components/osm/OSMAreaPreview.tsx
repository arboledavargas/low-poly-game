// game/components/osm/OSMAreaPreview.tsx
// Preview de validación del pipeline OSM. Dibuja en 3D:
//   - Cuadras cerradas (verde, encogidas por el inset) desde el grafo de calles.
//   - Calles "engordadas" (gris) geometrización.
// Todas las coordenadas vienen ya en metros locales (CITY_REFERENCE = origen del juego).

import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { loadMapArea } from '../../../services/osm/maparea.ts'
import { BLOCKS } from '../../../services/osm/config.ts'
import type { MapArea, Point2D } from '../../../services/osm/types.ts'

const Y = 0.3 // calles sobre el piso; las cuadras van más arriba

// polygonOffset negativo "trae" la capa hacia la cámara en el depth test.
// calles = capa base (0), cuadras = capa superior (-2): se dibujan adelante.
const streetMaterial = (
  <meshBasicMaterial
    color="#aaaaaa"
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={0}
    polygonOffsetUnits={0}
  />
)

const blockMaterial = (
  <meshBasicMaterial
    color="#00cc66"
    side={THREE.DoubleSide}
    polygonOffset
    polygonOffsetFactor={-2}
    polygonOffsetUnits={-2}
  />
)

// Convierte un polígono Point2D cerrado a un Shape de three (coordenadas X/Z -> XY).
function shapeFromPoints(points: Point2D[]): THREE.Shape {
  const shape = new THREE.Shape()
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (i === 0) shape.moveTo(p.x, p.z)
    else shape.lineTo(p.x, p.z)
  }
  const first = points[0]
  shape.lineTo(first.x, first.z)
  return shape
}

interface PreviewArea {
  id: number
  blocks: Point2D[][]
  streets: Point2D[][]
}

export function OSMAreaPreview() {
  const [areas, setAreas] = useState<PreviewArea[]>([])

  useEffect(() => {
    let cancelled = false

    Promise.all(BLOCKS.map((bounds) => loadMapArea(bounds))).then((loaded: MapArea[]) => {
      if (cancelled) return
      setAreas(
        loaded.map((a, i) => ({
          id: i,
          blocks: a.blocks.map((b) => b.points),
          streets: a.streets.map((s) => s.points),
        }))
      )
    })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <group>
      {areas.map((area) => (
        <group key={area.id}>
          {/* Calles geometrizadas (gris claro, opaco) */}
          {area.streets.map((street, si) => (
            <mesh key={`s${si}`} position={[0, Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <shapeGeometry args={[shapeFromPoints(street)]} />
              {streetMaterial}
            </mesh>
          ))}

          {/* Cuadras construibles (verde, encima de las calles) */}
          {area.blocks.map((block, bi) => (
            <mesh key={`b${bi}`} position={[0, Y + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <shapeGeometry args={[shapeFromPoints(block)]} />
              {blockMaterial}
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}