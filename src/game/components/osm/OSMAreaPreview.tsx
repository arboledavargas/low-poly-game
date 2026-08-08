// game/components/osm/OSMAreaPreview.tsx
// Preview de validación: dibuja el contorno de cada cuadra descargada de OSM
// (rectángulo del bbox) y sus calles, sobre el plano del juego. Todas las cuadras
// comparten el sistema de coordenadas del CITY_REFERENCE (origen del juego).

import { useEffect, useState } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { loadMapArea } from '../../../services/osm/maparea.ts'
import { BLOCKS } from '../../../services/osm/config.ts'
import type { Point2D } from '../../../services/osm/types.ts'

const Y = 0.2 // apenas sobre el piso para evitar z-fighting
const RESOLUTION = new THREE.Vector2(window.innerWidth, window.innerHeight)

function toV3(points: Point2D[]): THREE.Vector3[] {
  return points.map((p) => new THREE.Vector3(p.x, Y, p.z))
}

// Cierra el polígono: agrega el primer punto al final (drei Line no tiene "closed").
function closeLoop(points: THREE.Vector3[]): THREE.Vector3[] {
  return points.length > 0 ? [...points, points[0]] : points
}

interface LoadedBlock {
  id: number
  contours: THREE.Vector3[][]
  streets: THREE.Vector3[][]
}

export function OSMAreaPreview() {
  const [blocks, setBlocks] = useState<LoadedBlock[]>([])

  useEffect(() => {
    let cancelled = false

    Promise.all(BLOCKS.map((bounds) => loadMapArea(bounds))).then((areas) => {
      if (cancelled) return
      setBlocks(
        areas.map((area, i) => ({
          id: i,
          contours: [closeLoop(toV3(area.blockContour))],
          streets: area.streets.map((s) => toV3(s.nodes)),
        }))
      )
    })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <group>
      {blocks.map((block) => (
        <group key={block.id}>
          {block.contours.map((line, ci) => (
            <Line key={ci} points={line} color="#00ff88" lineWidth={2} resolution={RESOLUTION} />
          ))}
          {block.streets.map((line, si) => (
            <Line key={si} points={line} color="#ffaa00" lineWidth={1} resolution={RESOLUTION} />
          ))}
        </group>
      ))}
    </group>
  )
}