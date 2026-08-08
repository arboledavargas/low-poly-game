// services/osm/maparea.ts
// Director del pipeline OSM: encadena las 4 fases para un bbox dado.
//   Fase 1: RawExtractor          — datos crudos (ways + nodos lat/lon)
//   Fase 2: StreetGraphBuilder    — grafo de calles (nodos/aristas + anchos)
//   Fase 3: StreetGeometrizer     — calles "engordadas" como polígonos
//   Fase 4: BlockExtracter        — cuadras cerradas encogidas (ciclos + inset)
// Todas las fases comparten un mismo transformer global (CITY_REFERENCE = origen del juego).

import { makeGeoTransformer } from './coordinateTransform.ts'
import { CITY_REFERENCE } from './config.ts'
import { RawExtractor } from './rawExtractor.ts'
import { StreetGraphBuilder } from './streetGraph.ts'
import { StreetGeometrizer } from './streetGeometrizer.ts'
import { BlockExtracter } from './blockExtracter.ts'
import type { MapArea, OSMBounds } from './types.ts'

export { CITY_REFERENCE }
export type { OSMBounds, MapArea }

// Transformer único, compartido por todas las cuadras (una sola instancia).
const transform = makeGeoTransformer(CITY_REFERENCE)

export async function loadMapArea(bounds: OSMBounds): Promise<MapArea> {
  // Fase 1 (con fallback elegante: si Overpass falla, devolvemos un área vacía sin romper).
  let raw: Awaited<ReturnType<RawExtractor['extract']>> | null = null
  try {
    const extractor = new RawExtractor(bounds)
    raw = await extractor.extract()
  } catch (err) {
    console.warn('[osm] Overpass no disponible; área sin calles ni cuadras.', err)
    return { bounds, blocks: [], streets: [], graph: { edges: [], nodes: new Map() } }
  }

  // Fases 2-4 (puras, sin async)
  const graphBuilder = new StreetGraphBuilder(transform.toLocal)
  const graph = graphBuilder.build(raw)

  const geometrizer = new StreetGeometrizer()
  const streets = geometrizer.geometrize(graph)

  const extracter = new BlockExtracter()
  const blocks = extracter.extract(graph)

  return { bounds, blocks, streets, graph }
}