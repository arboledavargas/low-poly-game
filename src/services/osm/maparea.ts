// services/osm/maparea.ts
// Orquesta el flujo por cuadra: bbox → consulta Overpass → transformación a metros → MapArea.
// Fase B: el contorno de la cuadra es el rectángulo del bbox. Todas las cuadras se pasan
// por el MISMO transformer global (CITY_REFERENCE = origen del juego).

import { fetchOverpass } from './overpassClient.ts'
import type { OverpassResponse } from './overpassClient.ts'
import { makeGeoTransformer } from './coordinateTransform.ts'
import { CITY_REFERENCE } from './config.ts'
import type { OSMBounds, OSMWay, Point2D, MapArea } from './types.ts'

// Transformer único, compartido por todas las cuadras (una sola instancia).
const transform = makeGeoTransformer(CITY_REFERENCE)

// Construye el contorno (rectángulo) de la cuadra a partir de los 4 vértices del bbox.
function buildBlockContour(bounds: OSMBounds): Point2D[] {
  const corners = [
    { lat: bounds.minLat, lon: bounds.minLon },
    { lat: bounds.minLat, lon: bounds.maxLon },
    { lat: bounds.maxLat, lon: bounds.maxLon },
    { lat: bounds.maxLat, lon: bounds.minLon },
  ]
  return corners.map((c) => transform.toLocal(c.lat, c.lon))
}

// Los ways de OSM llegan como nodos referenciados por id; los resolvemos con el mapa de nodos.
function resolveWays(res: OverpassResponse): OSMWay[] {
  const nodes = new Map<number, { lat: number; lon: number }>()
  for (const el of res.elements) {
    if (el.type === 'node' && el.id && el.lat !== undefined && el.lon !== undefined) {
      nodes.set(el.id, { lat: el.lat, lon: el.lon })
    }
  }

  const ways: OSMWay[] = []
  for (const el of res.elements) {
    if (el.type !== 'way' || !el.nodes) continue
    const points: Point2D[] = []
    for (const nodeId of el.nodes) {
      const node = nodes.get(nodeId)
      if (node) points.push(transform.toLocal(node.lat, node.lon))
    }
    if (points.length > 0) {
      ways.push({ id: el.id, tags: el.tags ?? {}, nodes: points })
    }
  }
  return ways
}

export async function loadMapArea(bounds: OSMBounds): Promise<MapArea> {
  const contour = buildBlockContour(bounds)

  let streets: OSMWay[] = []
  try {
    const res = await fetchOverpass(bounds)
    streets = resolveWays(res)
  } catch (err) {
    // Fase B: el contorno no depende de la red; ante fallo seguimos con calles vacías.
    console.warn('[osm] Overpass no disponible, contorno del bbox sin calles.', err)
  }

  return {
    bounds,
    blockContour: contour,
    streets,
  }
}