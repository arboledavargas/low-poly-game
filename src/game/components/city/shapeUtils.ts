// game/components/city/shapeUtils.ts
// Helpers compartidos de los preview 3D: convierten polígonos Point2D del blackboard
// (coordenadas mundo X/Z) a geometrías de three. Comparten la cota de altura base.

import * as THREE from 'three'
import type { Point2D } from '../../../services/geometry/types.ts'

export const PREVIEW_Y = 0.3 // calles sobre el piso; cuadras y lotes arriba

// Línea del eje de calle: flota justo encima del asfalto del StreetPainter.
export const STREET_LINE_Y = PREVIEW_Y + 0.1

// Convierte un polígono Point2D a un Shape de three (coordenadas X/Z -> XY).
// Acepta readonly: el snapshot de Valtio congela los arrays.
export function shapeFromPoints(points: readonly Point2D[]): THREE.Shape {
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
// (para contornos). OJO: el relleno se monta con rotation=[-PI/2,0,0] sobre un shape
// (x,y)=>(x,z), lo que refleja el eje Z; la línea debe repetir el MISMO espejo (z→-z)
// para coincidir con los polígonos dibujados. La Y de cada vértice fija la altura.
export function linePoints(points: readonly Point2D[], y: number): Float32Array {
  const positions = new Float32Array(points.length * 3)
  points.forEach((p, i) => {
    positions[i * 3] = p.x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = -p.z
  })
  return positions
}