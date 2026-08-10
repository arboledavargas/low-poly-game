// services/city/housingArchitect.ts
// Arquitecto del parcelamiento. Consume 'block:sidewalked' (del bus): la acera ya fue
// sustraída por SidewalkArchitect, así que aquí se lotifica sobre el BLOQUE NETO
// (getSidewalk(blockId).buildablePolygon, nunca el bloque bruto — las casas no se
// meten sobre andenes). Convierte la geometría (X/Z mundo) al espacio del housing
// (x/y), lo lotifica y escribe los lotes en el blackboard. Emite 'block:parceled'
// cuando un bloque termina (hint para UI/progreso).

import { cityBus } from '../events/bus.ts'
import { getBlock, getSidewalk, registerLots } from './blackboard.ts'
import { toHousing, toWorld } from './adapter.ts'
import { housingOptionsFor } from './housingConfig.ts'
import { buildHousingBlock } from '../housing/index.ts'
import type { LotBoardEntry } from './blackboard.ts'

export class HousingArchitect {
  constructor() {
    cityBus.on('block:sidewalked', (event) => this.handleBlock(event))
  }

  private handleBlock(event: { blockId: string; buildableArea: number }): void {
    // Fuente única del polígono construible: el neto tras la asera (SidewalkArchitect).
    // Si por algún motivo falta (re-bootstrap), caemos al bloque bruto como respaldo.
    const sidewalk = getSidewalk(event.blockId)
    const entry = getBlock(event.blockId)
    const polygon = sidewalk?.buildablePolygon ?? entry?.polygon
    if (!polygon) return

    const options = housingOptionsFor(event.buildableArea, event.blockId)
    const { houses } = buildHousingBlock(toHousing(polygon), options)

    const boardLots: Array<Omit<LotBoardEntry, 'lotId' | 'blockId'>> = houses.map((house) => ({
      polygon: toWorld(house.polygon),
      area: house.area,
    }))
    const lotCount = registerLots(event.blockId, boardLots)

    cityBus.emit('block:parceled', { blockId: event.blockId, lotCount })
  }
}