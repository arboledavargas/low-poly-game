// services/city/osmArchitect.ts
// Arquitecto de la topografía: consume el servicio OSM y, por cada bloque extraído,
// lo deja en el blackboard y produce 'block:generated'. Los consumidores no conocen
// OSM: resuelven por blockId contra el blackboard.
//
// Contrato: primero se ESCRIBE el board, DESPUÉS se emite (un consumer que lee por
// id ya encuentra la geometría).

import { cityBus } from '../events/bus.ts'
import { loadMapArea } from '../osm/maparea.ts'
import { BLOCKS } from '../osm/config.ts'
import { cityBlackboard, registerBlocks, registerStreets } from './blackboard.ts'
import type { BlockBoardEntry } from './blackboard.ts'

export class OsmArchitect {
  async run(): Promise<void> {
    if (cityBlackboard.status === 'loading' || cityBlackboard.status === 'ready') return
    cityBlackboard.status = 'loading'

    try {
      const areas = await Promise.all(BLOCKS.map((bounds, idx) => loadMapArea(bounds).then((area) => ({ area, idx }))))

      for (const { area, idx } of areas) {
        registerStreets(area.streets.map((street) => street.points))

        const blocks: BlockBoardEntry[] = area.blocks.map((block) => ({
          blockId: `a${idx}:${block.id}`,
          polygon: block.points,
          area: block.area,
        }))
        registerBlocks(blocks)

        for (const block of blocks) {
          cityBus.emit('block:generated', { blockId: block.blockId, area: block.area })
        }
      }

      cityBlackboard.status = 'ready'
    } catch (err) {
      console.error('[city] OsmArchitect falló.', err)
      cityBlackboard.status = 'error'
    }
  }
}