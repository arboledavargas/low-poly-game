// services/city/massingAdapter.ts
// Adapter de ENTRADA del MassingArchitect: footprint → Scope 2D del core (bbox +
// frame identidad). La GRAMÁTICA y el materializer de cada casa viven ahora en las
// recipes (services/recipes/); este archivo solo prepara el root scope del footprint.

import { scopeFromSize } from '../shapeGrammar/index.ts'
import type { Scope } from '../shapeGrammar/types.ts'
import type { Point2D } from '../geometry/types.ts'
import { lotBBox } from './functionalZoneAdapter.ts'

// BBox del footprint → Scope 2D (w=0). La altura se la da la recipe (Building → extrude).
export function scopeFromFootprint(polygon: readonly Point2D[]): Scope {
  const { minX, minZ, maxX, maxZ } = lotBBox(polygon)
  return scopeFromSize(maxX - minX, maxZ - minZ)
}
