// services/city/functionalZoneAdapter.ts
// Adapter CONCRETO (sin interfaces) entre el polígono del lote (Point2D X/Z mundo) y
// el Scope del core de shape grammar. Dos funciones que hoy solo cubren el caso
// simple —"la casa ocupa todo el lote"— y que crecerán cuando existan setback/patio:
//
//   scopeFromLotPolygon  : Point2D[] → Scope  (bbox + frame identidad; el frame real
//                          rotado se derivará cuando haya recortes que lo requieran)
//   materializeZones      : árbol derivado + lote → zonas mañana (footprints hoy)
//
// El frame es IDENTIDAD por ahora: el footprint cubre TODO el lote, así que no hay
// diferencia entre bbox y geometría. Cuando lleguen setback/patio, este adapter
// pasará a clamar el frame real (o usar jsts) SOLO en el materializer, no en el core.

import { scopeFromSize } from '../shapeGrammar/index.ts'
import type { Scope, Shape } from '../shapeGrammar/types.ts'
import type { Point2D } from '../geometry/types.ts'

// Caja envolvente axis-aligned (bbox) del polígono del lote, en X/Z del mundo.
export function lotBBox(polygon: readonly Point2D[]): { minX: number; minZ: number; maxX: number; maxZ: number } {
  let minX = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxZ = -Infinity
  for (const p of polygon) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.z < minZ) minZ = p.z
    if (p.z > maxZ) maxZ = p.z
  }
  return { minX, minZ, maxX, maxZ }
}

// BBox del lote → Scope del core. u = X (ancho), v = Z (profundidad), frame identidad.
// El core razona en metros locales; la posición real se reconstituye en el materializer
// (el rect del scope guarda ox/oy para volver al mundo).
export function scopeFromLotPolygon(polygon: readonly Point2D[]): Scope {
  const { minX, minZ, maxX, maxZ } = lotBBox(polygon)
  return scopeFromSize(maxX - minX, maxZ - minZ)
}

// Devuelve el polígono X/Z mundo de la caja de un scope (frame identidad).
function scopePolygonToWorld(scope: Scope, minX: number, minZ: number): Point2D[] {
  const r = scope.rect
  const pts: Point2D[] = [
    { x: minX + r.ox, z: minZ + r.oy },
    { x: minX + r.ox + r.u, z: minZ + r.oy },
    { x: minX + r.ox + r.u, z: minZ + r.oy + r.v },
    { x: minX + r.ox, z: minZ + r.oy + r.v },
    { x: minX + r.ox, z: minZ + r.oy },
  ]
  return pts
}

// ¿Un scope cubre el 100% de otro? (para detectar "footprint == todo el lote")
// Compara el plano u/v completo. w/oz se ignoran: las zonas funcionales son 2D
// (el footprint no tiene altura todavía).
function scopeCovers(inner: Scope, outer: Scope): boolean {
  const a = inner.rect
  const b = outer.rect
  return a.ox === b.ox && a.oy === b.oy && a.u === b.u && a.v === b.v
}

export interface MaterializedZone {
  symbol: string // símbolo de la hoja (ej. 'Footprint')
  polygon: Point2D[] // cerrado, X/Z mundo
}

// Materializa el árbol de la grammar en polígonos X/Z mundo. CASO SIMPLE: solo existe
// la hoja 'Footprint' que cubre TODO el lote, y se materializa con el polígono ORIGINAL
// del lote (no el bbox): así la huella hereda la forma real (trapezoidal/curva si la
// hubiera). Cuando el footprint NO cubre todo, este adapter recortaría con la geometría
// real (jsts) — pendiente de implementar junto con setback/patio.
export function materializeZones(tree: Shape, lotPolygon: readonly Point2D[]): MaterializedZone[] {
  const rootRect = tree.scope.rect
  const { minX, minZ } = lotBBox(lotPolygon)
  const zones: MaterializedZone[] = []

  const walk = (shape: Shape): void => {
    if (shape.symbol === 'Footprint') {
      if (scopeCovers(shape.scope, { rect: rootRect } as Scope)) {
        zones.push({ symbol: shape.symbol, polygon: [...lotPolygon] })
      } else {
        // Huella parcial: aún sin soporte de clip (llegará con setback/ya). Usamos la
        // caja del scope como marcador de posición seguro.
        zones.push({ symbol: shape.symbol, polygon: scopePolygonToWorld(shape.scope, minX, minZ) })
      }
    }
    shape.children.forEach(walk)
  }
  walk(tree)

  return zones
}

// Área 2D (fórmula del zapatero) de una poligonal cerrada, en m².
export function ringArea(ring: readonly Point2D[]): number {
  if (ring.length < 3) return 0
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    sum += a.x * b.z - b.x * a.z
  }
  return Math.abs(sum) / 2
}