// services/city/functionalZonesArchitect.ts
// CONSUMIDOR de lotes. Deriva las ZONAS FUNCIONALES de cada casa (huella, future
// setback delantero, patio trasero...) disparando la shape grammar sobre el scope del
// lote. Por HOY solo existe el caso más simple: la casa ocupa TODO el lote →
// un único footprint por lote (símbolo 'Footprint', scope completo).
//
// Eventos:
//   escucha 'block:parceled'  (HousingArchitect terminó el loteado de un bloque)
//   emite   'footprint:created'  por CADA footprint derivado (por lote).
//
// En el futuro este arquitecto emitirá además setbacks/patios ('setback:created',
// 'yard:created'): la gramática crecerá con más símbolos y reglas SIN cambiar el
// contrato (eventos por entidad + blackboard como fuente de verdad).

import { cityBus } from '../events/bus.ts'
import { cityBlackboard, getFunctionalZone, registerFunctionalZone } from './blackboard.ts'
import { derive } from '../shapeGrammar/index.ts'
import type { Shape } from '../shapeGrammar/types.ts'
import type { Rules } from '../shapeGrammar/engine.ts'
import { materializeZones, ringArea, scopeFromLotPolygon } from './functionalZoneAdapter.ts'
import { hashString } from './housingConfig.ts'
import type { FunctionalZoneBoardEntry, LotBoardEntry } from './blackboard.ts'
import type { MaterializedZone } from './functionalZoneAdapter.ts'

// Gramática de zonas funcionales (v1 — caso simple).
//   Lot → Footprint   : el footprint es el scope COMPLETO (sin subdivisión, porque la
//                       casa ocupa todo el lote). La regla es manual (no usa split):
//                       no hay nada que partir, solo renombrar y plegar la hoja.
//   'Footprint' no tiene regla → el motor lo deja como hoja (terminal automático).
const LOT_TO_FOOTPRINT: Rules = {
  Lot: (shape: Shape) => [{ ...shape, symbol: 'Footprint', children: [] }],
}

export class FunctionalZonesArchitect {
  constructor() {
    cityBus.on('block:parceled', (event) => this.handleBlock(event.blockId))
  }

  private handleBlock(blockId: string): void {
    const lots = cityBlackboard.lots.filter((l) => l.blockId === blockId)
    for (const lot of lots) {
      this.deriveLot(lot)
    }
  }

  // Deriva las zonas funcionales de UN lote (la semilla es deterministic: mismo lote →
  // misma derivación). Publica los footprints y emite footprint:created por cada uno.
  private deriveLot(lot: LotBoardEntry): void {
    const scope = scopeFromLotPolygon(lot.polygon)
    const root: Shape = { id: 'root', symbol: 'Lot', scope, attrs: {}, children: [], path: [] }

    // Seed local del lote: la derivación (elegir tipos de zona en el futuro) será
    // reproducible por lote. Ahora la gramática es determinista de todos modos.
    const seed = hashString(lot.lotId)
    const tree = derive({ root, rules: LOT_TO_FOOTPRINT, seed })

    const zones = materializeZones(tree, lot.polygon)
    for (const zone of zones) {
      this.publishZone(lot, zone)
    }
  }

  private publishZone(lot: LotBoardEntry, zone: MaterializedZone): void {
    if (getFunctionalZone(`${lot.lotId}:fp`)) return // idempotente ante re-emisiones

    const entry: FunctionalZoneBoardEntry = {
      zoneId: `${lot.lotId}:fp`,
      lotId: lot.lotId,
      blockId: lot.blockId,
      kind: 'footprint',
      polygon: zone.polygon,
      area: ringArea(zone.polygon),
    }
    registerFunctionalZone(entry)
    cityBus.emit('footprint:created', { footprintId: entry.zoneId, lotId: lot.lotId })
  }
}