// services/housing/builder.ts
// Constructor de polígonos: traduce la decisión de un hogar (frente + dos
// profundidades) en un polígono concreto. La casa arranca como un trapecio que
// sigue el lindero de la calle; si el fondo "pincha", puede rehacerse como una
// caja de zapatos con la cara trasera paralela a la calle.

import { add, scale } from './geometry.ts'
import type { Point2D, Polygon } from './types.ts'

export interface HouseBlueprint {
  frontA: Point2D // esquina izquierda de la fachada sobre la calle
  frontB: Point2D // esquina derecha de la fachada sobre la calle
  inward: Point2D // dirección unitaria hacia el interior del bloque
  depthA: number // profundidad medida en frontA (m)
  depthB: number // profundidad medida en frontB (m)
}

// Trapezoide listo: [frontA, frontB, fondoB, fondoA].
export function createPolygon(bp: HouseBlueprint): Polygon {
  return [
    bp.frontA,
    bp.frontB,
    add(bp.frontB, scale(bp.inward, bp.depthB)),
    add(bp.frontA, scale(bp.inward, bp.depthA)),
  ]
}

// "Caja de zapatos": la face trasera queda paralela a la calle con la MENOR de
// las dos profundidades. El resultado es un subconjunto del trapezoide (queda
// dentro de los linderos que midió la familia), con cuatro esquinas limpias.
export function shoeBoxPolygon(bp: HouseBlueprint, minDepth: number): Polygon {
  const d = Math.max(minDepth, Math.min(bp.depthA, bp.depthB))
  return createPolygon({ ...bp, depthA: d, depthB: d })
}