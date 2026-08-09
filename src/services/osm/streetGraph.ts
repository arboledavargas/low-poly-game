// services/osm/streetGraph.ts
// FASE 2 — Grafo de calles.
// Convierte líneas sueltas de OSM en una red topológica de nodos y aristas.
//   - Nodos: intersecciones (dónde un way comparte un nodo con otro) y extremos de cada way.
//   - Aristas: tramos entre dos nodos, con su ancho derivado del tag highway.
// Los shape points intermedios del way se preservan en la geometría de la arista.

import type { Point2D, StreetEdge, StreetGraph } from '../geometry/types.ts'
import type { RawOsmData } from './types.ts'

// Tipos de vía aptos para autos (los que cierran cuadras). El resto de OSM
// (footway, path, cycleway, pedestrian, etc.) se ignora.
export const CAR_HIGHWAYS = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'road',
]

function isCarHighway(highway: string | undefined): boolean {
  return highway !== undefined && CAR_HIGHWAYS.includes(highway)
}

// Ancho típico de calzada por tipo de vía (metros). Para "engordar" calles y el inset.
const HIGHWAY_WIDTH_MAP: Record<string, number> = {
  motorway: 12,
  trunk: 11,
  primary: 9,
  secondary: 7,
  tertiary: 5,
  residential: 4,
  living_street: 3,
  unclassified: 4,
  service: 3,
  road: 4,
}

const DEFAULT_WIDTH = 4

function widthForHighway(highway: string | undefined): number {
  return highway ? (HIGHWAY_WIDTH_MAP[highway] ?? DEFAULT_WIDTH) : DEFAULT_WIDTH
}

export class StreetGraphBuilder {
  private readonly toLocal: (lat: number, lon: number) => { x: number; z: number }

  constructor(toLocal: (lat: number, lon: number) => { x: number; z: number }) {
    this.toLocal = toLocal
  }

  build(raw: RawOsmData): StreetGraph {
    // Solo vías de autos: las peatonales/ciclo no cierran cuadras.
    const carWays = raw.ways.filter((w) => isCarHighway(w.tags.highway))

    const projected = new Map<string, Point2D>()
    for (const node of raw.nodes) {
      projected.set(String(node.id), this.toLocal(node.lat, node.lon))
    }

    // Conteo de apariciones por nodo: un nodo compartido por 2+ ways es intersección,
    // y los extremos de cada way son siempre nodos (aunque sea un callejón sin salida).
    const usage = new Map<string, number>()
    for (const way of carWays) {
      for (const id of way.nodeIds) usage.set(String(id), (usage.get(String(id)) ?? 0) + 1)
    }

    const edges: StreetEdge[] = []
    const nodes = new Map<string, Point2D>()

    for (const way of carWays) {
      this.splitWayIntoEdges(way, projected, usage, nodes, edges)
    }

    return { edges, nodes }
  }

  // Recorre un way y lo parte en aristas: cada vez que encuentra un nodo "relevante"
  // (intersección o extremo del way), cierra la arista actual.
  private splitWayIntoEdges(
    way: RawOsmData['ways'][number],
    projected: Map<string, Point2D>,
    usage: Map<string, number>,
    nodes: Map<string, Point2D>,
    edges: StreetEdge[]
  ) {
    const ids = way.nodeIds.map(String)
    if (ids.length < 2) return // un way sin al menos dos nodos no forma segmento

    const width = widthForHighway(way.tags.highway)
    const isIntersection = (id: string) => (usage.get(id) ?? 0) >= 2

    let segmentStart: string | null = null
    let segmentPoints: Point2D[] = []

    const flushSegment = (toId: string) => {
      if (segmentStart === null || segmentPoints.length < 2) return
      const fromId = segmentStart
      const from = nodes.get(fromId)
      const to = projected.get(toId)
      if (!from || !to) return
      const points = [...segmentPoints, to]
      edges.push({
        id: `${way.id}_${fromId}_${toId}`,
        from: fromId,
        to: toId,
        highway: way.tags.highway ?? 'unclassified',
        width,
        points,
      })
    }

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      const pt = projected.get(id)
      if (!pt) continue

      const isFirst = i === 0
      const isLast = i === ids.length - 1
      const isJunction = isIntersection(id) || isFirst || isLast

      if (isFirst) {
        segmentStart = id
        nodes.set(id, pt)
        segmentPoints = [pt]
        continue
      }

      segmentPoints.push(pt)

      if (isJunction && segmentStart !== null && segmentStart !== id) {
        flushSegment(id)
        nodes.set(id, pt)
        segmentStart = id
        segmentPoints = [pt]
      } else if (isJunction) {
        // nodo que ya está activo (cerrado anterior); solo marcar como unión
        nodes.set(id, pt)
      }
    }
  }
}