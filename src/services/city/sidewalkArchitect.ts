// services/city/sidewalkArchitect.ts
// CONSUMIDOR de los bloques. Calcula la ACERA de cada manzana: la franja de ancho fijo
// alrededor del bloque (sobre el borde de la cuadra) que se sustrae ANTES de lotificar.
// Publica en el blackboard el BLOQUE NETO (superficie construible, sin la acera) y
// anuncia 'block:sidewalked' por CADA bloque, justo después de 'block:generated'.
//
// HousingArchitect ya no escucha 'block:generated': escucha 'block:sidewalked' y
// lotifica sobre `buildablePolygon` (fuente única: getSidewalk). Si el bloque era
// demasiado chico para una franja, buildablePolygon == bloque original (sin acera),
// así nunca destruimos manzanas ni metemos "cunetas".
//
// Reactivo: escucha 'block:generated'. Solo lee cityBlackboard (fuente de verdad);
// nunca toca OSM ni al productor.

import { cityBus } from '../events/bus.ts'
import { planSidewalk } from '../geometry/sidewalkPlanter.ts'
import { getBlock, getSidewalk, registerSidewalk } from './blackboard.ts'
import type { SidewalkBoardEntry } from './blackboard.ts'

// Idempotencia local por bloque: si 'block:generated' se re-emite (re-bootstrap), no
// duplicar entradas de asera para el mismo bloque. Solo registra la primera vez.
function alreadyProcessed(blockId: string): boolean {
  return getSidewalk(blockId) !== undefined
}

export class SidewalkArchitect {
  constructor() {
    cityBus.on('block:generated', (event) => this.handleBlock(event.blockId))
  }

  private handleBlock(blockId: string): void {
    const block = getBlock(blockId)
    if (!block) return
    if (alreadyProcessed(blockId)) return

    const { buildablePolygon, buildableArea } = planSidewalk(block.polygon)

    const entry: SidewalkBoardEntry = {
      sidewalkId: `${blockId}:sw`,
      blockId,
      buildablePolygon,
      buildableArea,
    }
    registerSidewalk(entry)

    cityBus.emit('block:sidewalked', { blockId, buildableArea })
  }
}