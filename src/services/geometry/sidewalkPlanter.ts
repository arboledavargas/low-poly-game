// services/geometry/sidewalkPlanter.ts
// Planificador de aceras (motor puro). Dado un bloque (lo que queda de la cuadra tras
// quitar el asfalto) calcula la superficie NETA construible: el bloque encogido por un
// ancho fijo de acera. La acera real (la franja) la pintará un futuro SidewalkPainter
// como la diferencia `bloque − neto`; aquí solo se necesita el polígono neto para que
// el housing no meta casas sobre el andón.
//
// Obra pura sobre una poligonal cerrada Point2D → Point2D out. No conoce OSM ni el
// blackboard. Cuando el bloque es demasiado chico para que quede una franja útil de
// ancho fijo, devuelve el bloque completo (sin acera) para no destruir manzanas.

import { robustBuffer, ringToPolygon, polygonToPoints } from './jsts.ts'
import type { Point2D } from './types.ts'

// Ancho fijo de acera (m). Valor simplificado: más adelante podrá variar por tipo de
// vía adyacente o por reglas de la manzana sin cambiar el contrato.
export const SIDEWALK_WIDTH = 2

export interface PlannedSidewalk {
  // Polígono neto construible (cerrado, X/Z): bloque − franja de asera.
  buildablePolygon: Point2D[]
  // Área neta en m² (para el hint del evento y logs del housing).
  buildableArea: number
  // true si se pudo restar una franja real; false si el bloque era demasiado chico.
  hasSidewalk: boolean
}

export function planSidewalk(blockPolygon: Point2D[], widthM: number = SIDEWALK_WIDTH): PlannedSidewalk {
  if (blockPolygon.length < 3) {
    return { buildablePolygon: blockPolygon, buildableArea: ringArea(blockPolygon), hasSidewalk: false }
  }

  const inner = polygonToPoints(robustBuffer(ringToPolygon(blockPolygon), -widthM))

  // Si el encogido colapsa (bloque más angosto que 2×ancho de asera en algún punto) o
  // pierde casi toda el área, devolvemos el bloque completo: mejor sin asera que sin casa.
  if (inner.length < 3) {
    return { buildablePolygon: blockPolygon, buildableArea: ringArea(blockPolygon), hasSidewalk: false }
  }

  const buildableArea = ringArea(inner)
  if (buildableArea < ringArea(blockPolygon) * 0.15) {
    return { buildablePolygon: blockPolygon, buildableArea: ringArea(blockPolygon), hasSidewalk: false }
  }

  return { buildablePolygon: inner, buildableArea, hasSidewalk: true }
}

// Área 2D de una poligonal cerrada (fórmula del zapatero), en m².
function ringArea(ring: readonly Point2D[]): number {
  if (ring.length < 3) return 0
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    sum += a.x * b.z - b.x * a.z
  }
  return Math.abs(sum) / 2
}