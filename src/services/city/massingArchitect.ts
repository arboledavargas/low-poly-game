// services/city/massingArchitect.ts
// CONSUMIDOR de footprints. Deriva la estructura 3D de cada casa consultando una
// RECIPE del catálogo (recipes/registry.ts): la recipe decide la gramática y
// materializa pisos + fachada. Publica el resultado en cityBlackboard.massings y
// emite 'massing:created' por entidad — mismo contrato que los demás arquitectos.
//
// Eventos:
//   escucha 'footprint:created'  (FunctionalZonesArchitect derivó la huella)
//   emite   'massing:created'     por cada casa.
//
// Determinismo: la semilla es hashString(footprintId) → mismo footprint = mismo
// volumen. Alturas en Y son relativas al nivel del lote (baseY 0 = piso 1).

import { cityBus } from '../events/bus.ts'
import { cityBlackboard, getFunctionalZone, registerMassing } from './blackboard.ts'
import type { Shape } from '../shapeGrammar/types.ts'
import { scopeFromFrame } from './massingAdapter.ts'
import { orientedBoxFromPolygon, streetFrameFromPolygon } from '../geometry/obb.ts'
import { hashString } from './housingConfig.ts'
import { getRecipe } from '../recipes/index.ts'
import type { MassingBoardEntry } from './blackboard.ts'

// Tipología asignada a todos los footprints por ahora (default del catálogo).
const RECIPE_ID = 'single-floor-small-house'

export class MassingArchitect {
  constructor() {
    cityBus.on('footprint:created', (event) => this.handleFootprint(event.footprintId))
  }

  private handleFootprint(footprintId: string): void {
    const footprint = getFunctionalZone(footprintId)
    if (!footprint || footprint.kind !== 'footprint') return

    // Idempotente ante re-emisiones de footprints ya procesados.
    const massingId = `${footprintId}:m`
    if (cityBlackboard.massings.some((m) => m.massingId === massingId)) return

    const recipe = getRecipe(RECIPE_ID)
    if (!recipe) return

    // Marco local de la casa orientado al FRENTE: la arista del footprint más cercana
    // a una calle (eje de StreetSegment) se convierte en v=0, la fachada — la puerta
    // mira a la calle aunque el lote sea angosto y profundo. Si no hay calles aún,
    // cae al bbox de área mínima (frente arbitrario).
    const centerlines = cityBlackboard.streetSegments.map((s) => s.centerline)
    const frame = streetFrameFromPolygon(footprint.polygon, centerlines) ?? orientedBoxFromPolygon(footprint.polygon)
    const scope = scopeFromFrame(frame)
    const root: Shape = {
      id: 'root',
      symbol: recipe.rootSymbol,
      scope,
      attrs: { area: footprint.area },
      children: [],
      path: [],
    }

    // Seed del footprint: mismo footprint → mismo massing (pisos/fachada estables).
    const seed = hashString(footprintId)
    const tree = recipe.derive(root, seed)
    const out = recipe.materialize(tree, footprint.polygon, frame)
    if (out.floors.length === 0) return

    const entry: MassingBoardEntry = {
      massingId,
      footprintId,
      lotId: footprint.lotId,
      blockId: footprint.blockId,
      recipeId: recipe.id,
      frame,
      floors: out.floors,
      facade: out.facade,
    }
    registerMassing(entry)
    cityBus.emit('massing:created', { massingId, footprintId })
  }
}
