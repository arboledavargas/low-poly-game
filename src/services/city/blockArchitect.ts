// services/city/blockArchitect.ts
// CONSUMIDOR del grafo de calles. Detecta las cuadras cerradas (fase 4:
// BlockExtracter) a partir del grafo y las publica en el blackboard, emitiendo
// 'block:generated' por CADA cuadra. HousingArchitect ya escucha ese evento y no
// necesita cambios.
//
// Reactivo: escucha 'graph:updated'. Solo lee cityBlackboard.rawGraph (fuente de
// verdad); nunca toca OSM ni al productor.

import { cityBus } from '../events/bus.ts'
import { BlockExtracter } from '../geometry/blockExtracter.ts'
import { cityBlackboard, registerBlocks } from './blackboard.ts'
import type { BlockBoardEntry } from './blackboard.ts'

export class BlockArchitect {
  constructor() {
    cityBus.on('graph:updated', () => this.extractBlocks())
  }

  private extractBlocks(): void {
    const graph = cityBlackboard.rawGraph
    if (!graph) return

    const blocks = new BlockExtracter().extract(graph)
    if (blocks.length === 0) return

    // El grafo global fusiona todos los rectángulos en un solo mundo: el prefijo 'a0'
    // (área 0) identifica a la manzana virtual única que los agrupa.
    const entries: BlockBoardEntry[] = blocks.map((block) => ({
      blockId: `a0:${block.id}`,
      polygon: block.points,
      area: block.area,
    }))

    registerBlocks(entries)
    for (const entry of entries) {
      cityBus.emit('block:generated', { blockId: entry.blockId, area: entry.area })
    }
  }
}