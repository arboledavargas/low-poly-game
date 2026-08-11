// services/recipes/singleFloorSmallHouse.ts
// PRIMERA recipe del catálogo: la "casita" medellinense de UNA planta. Gramática:
//
//   Building → [Mass (volumen 1 piso) + Facade (muro frontal u×w)]
//   Mass     → 1 Floor (cubre el 100% del footprint)
//   Facade   → split('u'): Wall | DoorCol | WindowCol×n | Wall   (n = 1 o 2 ventanas)
//   DoorCol  → split('w'): Door (abajo) + Wall (arriba)
//   WindowCol→ split('w'): Wall (sillín) + Window + Wall (dintel)
//
// Hojas que materializa: 'Floor' → piso (volumen), 'Door'/'Window' → huecos de fachada.
// Autocontenida: solo importa el core de shapeGrammar y los tipos de geometría pura.
// CERO deps del layer de ciudad (no hay ciclo: city → recipes, nunca recipes → city).

import { derive, scopeFromSize, scopeWithHeight, split } from '../shapeGrammar/index.ts'
import type { Ctx, Rules } from '../shapeGrammar/engine.ts'
import type { Shape } from '../shapeGrammar/types.ts'
import type { HouseFrame, Point2D } from '../geometry/types.ts'
import { toLocalPoint } from '../geometry/obb.ts'
import type { FacadeElement, HouseFacade, HouseRecipeOutput, Recipe, RecipeFloor } from './types.ts'

export interface SingleFloorParams {
  floorHeight: number // altura del piso (m)
  doorWidth: number
  doorHeight: number
  windowWidth: number
  windowHeight: number
  windowSill: number // base de la ventana sobre el piso (m)
  minWindows: number // 1
  maxWindows: number // 2
}

// Dimensiones en MÚLTIPLOS EXACTOS de 0.2 m (la resolución del boxel): así cada hueco
// de la fachada cae en un número entero de celdas (puerta 1.4×2.2 = 7×11 celdas) y los
// voxel assets se estampan sin redondeos que dejen restos.
export const SINGLE_FLOOR_DEFAULTS: SingleFloorParams = {
  floorHeight: 3.0, // 15 celdas
  doorWidth: 1.4, // 7 celdas
  doorHeight: 2.2, // 11 celdas
  windowWidth: 1.2, // 6 celdas
  windowHeight: 1.2, // 6 celdas
  windowSill: 1.0, // 5 celdas
  minWindows: 1,
  maxWindows: 2,
}

export interface SingleFloorAttrs {
  area?: number
  floor?: number
}

// ---------- gramática (reglas cerradas sobre `p`) ----------

function buildRules(p: SingleFloorParams): Rules<SingleFloorAttrs> {
  return {
    // Building → dos ramas: el volumen extruido (Mass) y el muro frontal (Facade).
    // La Facade es un plano u×w con v=0: el "frente" de la casa que da a la calle.
    Building: (shape) => {
      const width = shape.scope.size('u')
      const mass: Shape<SingleFloorAttrs> = {
        ...shape,
        symbol: 'Mass',
        scope: scopeWithHeight(shape.scope, p.floorHeight),
        attrs: { ...shape.attrs, floor: 0 },
        children: [],
      }
      const facade: Shape<SingleFloorAttrs> = {
        ...shape,
        symbol: 'Facade',
        scope: scopeFromSize(width, 0, p.floorHeight),
        attrs: { ...shape.attrs },
        children: [],
      }
      return [mass, facade]
    },

    // Mass → un solo piso que cubre todo el footprint.
    Mass: (shape) => [
      {
        ...shape,
        symbol: 'Floor',
        scope: shape.scope.slice('w', 0, p.floorHeight),
        attrs: { ...shape.attrs, floor: 0 },
        children: [],
      },
    ],

    // Facade → columnas horizontales: [Wall][DoorCol][WindowCol×n][Wall].
    // Si la puerta ni siquiera cabe, devolvemos [] → muro ciego (facade sin huecos).
    Facade: (shape, ctx: Ctx) => {
      const W = shape.scope.size('u')
      let n = ctx.rng.next() < 0.5 ? p.minWindows : p.maxWindows
      while (n > 0 && p.doorWidth + n * p.windowWidth > W) n--
      if (n === 0) {
        if (p.doorWidth > W) return []
        const margin = (W - p.doorWidth) / 2
        return split<SingleFloorAttrs>('u', [
          { abs: margin, symbol: 'Wall' },
          { abs: p.doorWidth, symbol: 'DoorCol' },
          { abs: margin, symbol: 'Wall' },
        ])(shape, ctx)
      }
      const content = p.doorWidth + n * p.windowWidth
      const margin = (W - content) / 2
      const pieces: Array<{ abs: number; symbol: string }> = [
        { abs: margin, symbol: 'Wall' },
        { abs: p.doorWidth, symbol: 'DoorCol' },
      ]
      for (let i = 0; i < n; i++) pieces.push({ abs: p.windowWidth, symbol: 'WindowCol' })
      pieces.push({ abs: margin, symbol: 'Wall' })
      return split<SingleFloorAttrs>('u', pieces)(shape, ctx)
    },

    // DoorCol → puerta abajo (base en 0), muro arriba.
    DoorCol: split<SingleFloorAttrs>('w', [
      { abs: p.doorHeight, symbol: 'Door' },
      { rel: 1, symbol: 'Wall' },
    ]),

    // WindowCol → sillín abajo, ventana, dintel arriba.
    WindowCol: split<SingleFloorAttrs>('w', [
      { abs: p.windowSill, symbol: 'Wall' },
      { abs: p.windowHeight, symbol: 'Window' },
      { rel: 1, symbol: 'Wall' },
    ]),
  }
}

// ---------- materializer (árbol → datos semánticos) ----------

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

// Árbol → { floors, facade } en el MARCO LOCAL de la casa. La fachada vive en el borde
// v=0 del marco (el "frente" del OBB; el v=0 de la scope raíz). Los huecos Door/Window
// heredan de la columna: x = rect.ox (offset en u local), y = rect.oz (0 = nivel del
// lote). El polígono de los pisos es el footprint transformado a local.
export function materializeSingleFloorHouse(
  tree: Shape,
  footprint: readonly Point2D[],
  frame: HouseFrame,
): HouseRecipeOutput {
  const local = footprint.map((p) => toLocalPoint(frame, p))
  const floors: RecipeFloor[] = []
  const facade: HouseFacade = {
    originX: 0,
    originZ: 0,
    width: 0,
    height: 0,
    door: null,
    windows: [],
  }

  const walk = (shape: Shape): void => {
    if (shape.symbol === 'Facade') {
      facade.width = shape.scope.size('u')
      facade.height = shape.scope.size('w')
    }
    if (shape.children.length === 0) {
      if (shape.symbol === 'Floor') {
        const r = shape.scope.rect
        floors.push({
          index: (shape.attrs as { floor?: number }).floor ?? 0,
          polygon: [...local],
          baseY: r.oz,
          topY: r.oz + r.w,
          height: r.w,
          area: ringArea(local),
        })
      } else if (shape.symbol === 'Door' || shape.symbol === 'Window') {
        const r = shape.scope.rect
        const el: FacadeElement = {
          kind: shape.symbol === 'Door' ? 'door' : 'window',
          x: r.ox,
          y: r.oz,
          width: r.u,
          height: r.w,
        }
        if (el.kind === 'door') facade.door = el
        else facade.windows.push(el)
      }
    }
    shape.children.forEach(walk)
  }
  walk(tree)

  return { floors, facade }
}

// ---------- la recipe ----------

export const singleFloorSmallHouse: Recipe<SingleFloorParams, HouseRecipeOutput> = {
  id: 'single-floor-small-house',
  params: SINGLE_FLOOR_DEFAULTS,
  rootSymbol: 'Building',
  derive: (root: Shape, seed: number) =>
    derive({ root: root as Shape<SingleFloorAttrs>, rules: buildRules(SINGLE_FLOOR_DEFAULTS), seed }),
  materialize: materializeSingleFloorHouse,
}
