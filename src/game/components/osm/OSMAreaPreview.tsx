// game/components/osm/OSMAreaPreview.tsx
// Preview del pipeline de la ciudad. Consume el blackboard (fuente de verdad),
// NO accede a OSM directamente. Dibuja en 3D:
//   - Calles geometrizadas (gris)
//   - Cuadras construibles (verde, con el inset del blockExtracter)
//   - Lotes parcelados por HousingArchitect (amarillo translúcido, encima)
// El bootstrap de la ciudad se dispara aquí (una sola vez, idempotente).
// Todas las coordenadas vienen ya en metros locales (X/Z, origen del juego).

import { useEffect } from 'react'
import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { bootstrapCity, cityBlackboard } from '../../../services/city/index.ts'
import type { Point2D } from '../../../services/osm/types.ts'

const Y = 0.3 // calles sobre el piso; cuadras y lotes arriba

// polygonOffset negativo "trae" la capa hacia la cámara en el depth test.
// calles = capa base (0), cuadras (-2), lotes (-4): se dibujan adelante.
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

// Contorno de lote/casa: LineLoop negro para delimitar cada casa (no la manzana).
const outlineMaterial = <lineBasicMaterial color="#000000" />
const OUTLINE_Y = Y + 0.125 // encima del relleno del lote (Y+0.1), sin z-fight

// Convierte un polígono Point2D publicado a un Shape de three (coordenadas X/Z -> XY).
// Acepta readonly: el snapshot de Valtio congela los arrays.
function shapeFromPoints(points: readonly Point2D[]): THREE.Shape {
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

// Convierte un polígono Point2D cerrado a un buffer Float32Array de X/Y/Z en el plano
// (para el contorno). OJO: el relleno se monta con rotation=[-PI/2,0,0] sobre un shape
// (x,y)=>(x,z), lo que refleja el eje Z; la línea debe repetir el MISMO espejo (z→-z)
// para coincidir con los polígonos dibujados. La Y de cada vértice fija la altura.
function linePoints(points: readonly Point2D[], y: number): Float32Array {
  const positions = new Float32Array(points.length * 3)
  points.forEach((p, i) => {
    positions[i * 3] = p.x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = -p.z
  })
  return positions
}

export function OSMAreaPreview() {
  const { streets, blocks, lots } = useSnapshot(cityBlackboard)

  useEffect(() => {
    bootstrapCity()
  }, [])

  return (
    <group>
      {/* Calles geometrizadas (gris claro, opaco) */}
      {streets.map((street, si) => (
        <mesh key={`s${si}`} position={[0, Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[shapeFromPoints(street)]} />
          {streetMaterial}
        </mesh>
      ))}

      {/* Cuadras construibles (verde, encima de las calles) */}
      {blocks.map((block) => (
        <mesh key={block.blockId} position={[0, Y + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[shapeFromPoints(block.polygon)]} />
          {blockMaterial}
        </mesh>
      ))}

      {/* Lotes del HousingArchitect (amarillo translúcido, sobre las cuadras),
          cada uno con su contorno negro que delimita la casa */}
      {lots.map((lot) => (
        <group key={lot.lotId}>
          <mesh position={[0, Y + 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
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