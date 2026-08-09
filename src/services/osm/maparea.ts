// services/osm/maparea.ts
// Carga de un área OSM completa para un bbox (usada por scripts dev como bevelCheck).
// Encadena las 4 fases; las Fases 3-4 (geometría) viven en services/geometry y aquí
// solo se importan:
//   Fase 1: RawExtractor          — datos crudos (ways + nodos lat/lon)
//   Fase 2: StreetGraphBuilder    — grafo de calles (nodos/aristas + anchos)
//   Fase 3: StreetGeometrizer     — calles "engordadas" como polígonos
//   Fase 4: BlockExtracter        — cuadras cerradas encogidas (ciclos + inset)
// Todas las fases comparten un mismo transformer global (CITY_REFERENCE = origen del juego).

import { makeGeoTransformer } from './coordinateTransform.ts'
import { CITY_REFERENCE } from './config.ts'
import { RawExtractor } from './rawExtractor.ts'
import { StreetGraphBuilder } from './streetGraph.ts'
import { StreetSegmenter } from '../geometry/streetSegmenter.ts'
import { StreetGeometrizer } from '../geometry/streetGeometrizer.ts'
import { BlockExtracter } from '../geometry/blockExtracter.ts'
import type { MapArea, OSMBounds, RawNode, RawOsmData, RawWay } from './types.ts'

export { CITY_REFERENCE }
export type { OSMBounds, MapArea }

// Transformer único, compartido por todas las cuadras (una sola instancia).
const transform = makeGeoTransformer(CITY_REFERENCE)

// Proyección compartida: el proveedor de datos (OsmArchitect) la usa para construir
// el grafo global; todos los rectángulos caen en el MISMO sistema de metros locales.
export const toLocal = transform.toLocal

// Fusión de los datos crudos de varios rectángulos en UN solo dataset.
// Los bboxes pueden solaparse en el mapa; por eso se deduplica por id de nodo y way
// (la misma vía podría llegar repetida). El lazo del bbox fusionado es el envoltorio
// que los contiene todos (solo informativo: el grafo no usa bounds).
export function mergeRawAreas(raws: Array<RawOsmData | null>): RawOsmData {
  const present = raws.filter((r): r is RawOsmData => r !== null)

  const nodes = new Map<number, RawNode>()
  const ways = new Map<number, RawWay>()
  for (const raw of present) {
    for (const n of raw.nodes) if (!nodes.has(n.id)) nodes.set(n.id, n)
    for (const w of raw.ways) if (!ways.has(w.id)) ways.set(w.id, w)
  }

  const bounds: OSMBounds =
    present.length === 0
      ? { minLat: 0, minLon: 0, maxLat: 0, maxLon: 0 }
      : {
          minLat: Math.min(...present.map((r) => r.bounds.minLat)),
          minLon: Math.min(...present.map((r) => r.bounds.minLon)),
          maxLat: Math.max(...present.map((r) => r.bounds.maxLat)),
          maxLon: Math.max(...present.map((r) => r.bounds.maxLon)),
        }

  return { bounds, nodes: [...nodes.values()], ways: [...ways.values()] }
}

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

  const segments = new StreetSegmenter().segment(graph)
  const geometrizer = new StreetGeometrizer()
  const streets = geometrizer.geometrize(segments)

  const extracter = new BlockExtracter()
  const blocks = extracter.extract(graph)

  return { bounds, blocks, streets, graph }
}