// services/city/osmArchitect.ts
// PROVEEDOR de datos OSM (Fases 1 y 2 únicamente).
// Su responsabilidad se redujo: ya NO geometriza calles (Fase 3) ni extrae cuadras
// (Fase 4). Solo descarga las vías (RawExtractor), las convierte en el grafo de
// calles (StreetGraphBuilder) y publica ESE grafo en el blackboard como ÚNICO punto
// de verdad. Luego lo anuncia con 'graph:updated'; los arquitectos de calles y
// cuadras (consumidores) reaccionan al evento.
//
// Contrato: primero se ESCRIBE el grafo (updateRawGraph), DESPUÉS se emite, de forma
// que un consumer que lee el board ya encuentra los datos.

import { cityBus } from '../events/bus.ts'
import { BLOCKS } from '../osm/config.ts'
import { mergeRawAreas, toLocal } from '../osm/maparea.ts'
import { RawExtractor } from '../osm/rawExtractor.ts'
import { StreetGraphBuilder } from '../osm/streetGraph.ts'
import { cityBlackboard, updateRawGraph } from './blackboard.ts'

export class OsmArchitect {
  async run(): Promise<void> {
    if (cityBlackboard.status === 'loading' || cityBlackboard.status === 'ready') return
    cityBlackboard.status = 'loading'

    try {
      // Fase 1: datos crudos por rectángulo (bbox). Si la red falla en uno, queda vacío
      // y el resto sigue; el área degrada a "sin calles ni cuadras" sin romper nada.
      // Pero si TODAS las áreas fallan (sin red / Overpass caído), la ciudad no puede
      // construirse: se lanza para que el status pase a 'error' y la UI lo muestre.
      const raws = await Promise.all(
        BLOCKS.map(async (bounds) => {
          try {
            return await new RawExtractor(bounds).extract()
          } catch (err) {
            console.warn('[city] Overpass no disponible; área sin calles ni cuadras.', err)
            return null
          }
        }),
      )
      if (raws.every((r) => r === null)) {
        throw new Error('Overpass API no disponible: todas las áreas fallaron')
      }

      // Fase 2: un solo grafo global, fusionando todos los rectángulos (dedupe por id).
      const graph = new StreetGraphBuilder(toLocal).build(mergeRawAreas(raws))

      updateRawGraph(graph)
      cityBus.emit('graph:updated', { nodeCount: graph.nodes.size, edgeCount: graph.edges.length })

      cityBlackboard.status = 'ready'
    } catch (err) {
      console.error('[city] OsmArchitect falló.', err)
      cityBlackboard.status = 'error'
    }
  }
}