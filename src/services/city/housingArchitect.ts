// services/city/housingArchitect.ts
// Arquitecto del parcelamiento. Consume 'block:generated' (del bus), convierte la
// geometría del bloque (X/Z mundo) al espacio del housing (x/y), lo lotifica y
// escribe los lotes en el blackboard. Emite 'block:parceled' cuando un bloque
// termina (hint para UI/progreso).

import { cityBus } from '../events/bus.ts'
import { getBlock, registerLots } from './blackboard.ts'
import { toHousing, toWorld } from './adapter.ts'
import { housingOptionsFor } from './housingConfig.ts'
import { generateHousingBlock } from '../housing/index.ts'
import type { LotBoardEntry } from './blackboard.ts'

export class HousingArchitect {
  constructor() {
    cityBus.on('block:generated', (event) => this.handleBlock(event))
  }

  private handleBlock(event: { blockId: string; area: number }): void {
    const entry = getBlock(event.blockId)
    if (!entry) return

    const options = housingOptionsFor(event.area, event.blockId)
    const { houses } = generateHousingBlock(toHousing(entry.polygon), options)

    const boardLots: Array<Omit<LotBoardEntry, 'lotId' | 'blockId'>> = houses.map((house) => ({
      polygon: toWorld(house.polygon),
      area: house.area,
    }))
    const lotCount = registerLots(event.blockId, boardLots)

    cityBus.emit('block:parceled', { blockId: event.blockId, lotCount })
  }
}