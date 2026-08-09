// services/housing/validator.ts
// Validación: ¿una casa candidata está limpia? Detecta conflictos (solapes con
// vecinos) y esquinas agudas, todo con geometría pura. No decide nada: solo
// constata si es aceptable o no.

import { hasOverlap, minInteriorAngleDeg } from './geometry.ts'
import type { Point2D, Polygon } from './types.ts'
import type { ConstraintSet } from './rules.ts'

// ¿La casa toca a alguno de los polígonos ya construidos, más allá de la
// tolerancia de contacto? (`tolerance` por defecto permite que las paredes
// medianeras se toquen sin considerar conflicto.)
export function conflictsWith(poly: Polygon, existing: Polygon[], tolerance = 1e-6): boolean {
  for (const other of existing) {
    if (hasOverlap(poly, other, tolerance)) return true
  }
  return false
}

// ¿Quedó alguna esquina con ángulo interior menor al mínimo exigido?
export function hasSharpCorners(poly: Point2D[], c: ConstraintSet): boolean {
  return minInteriorAngleDeg(poly) < c.minCornerAngleDeg
}