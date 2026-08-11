// services/city/massingAdapter.ts
// Adapter de ENTRADA del MassingArchitect: frame → Scope 2D del core (bbox local del
// OBB + frame identidad). La GRAMÁTICA y el materializer de cada casa viven ahora en
// las recipes (services/recipes/); este archivo solo prepara el root scope a partir
// del marco local de la casa (u = eje largo, v = profundidad).

import { scopeFromSize } from '../shapeGrammar/index.ts'
import type { Scope } from '../shapeGrammar/types.ts'
import type { HouseFrame } from '../geometry/types.ts'

// BBox del marco local (u×v) → Scope 2D (w=0). La altura se la da la recipe.
export function scopeFromFrame(frame: HouseFrame): Scope {
  return scopeFromSize(frame.uLen, frame.vLen)
}
