// services/geometry/streetSegmenter.ts
// Segmentación topológica de la red de calles: por CADA arista del grafo genera un
// StreetSegment (su identidad + su geometría "engordada"). Es el motor que conserva
// la topología que la unión del geometrizer descarta: aquí cada tramo sabe su id,
// sus nodos extremos, su ancho/clase de vía y su eje axial.
//
// Obra pura sobre StreetGraph (in → Segmentos out). Los polígonos quedan
// superpuestos en los cruces; la partición/vestido de intersecciones es problema de
// los consumidores (StreetPainter / SidewalkArchitect).

import { robustBuffer, toLineString, polygonToPoints } from './jsts.ts'
import type { StreetGraph, StreetSegment } from './types.ts'

export class StreetSegmenter {
  segment(graph: StreetGraph): StreetSegment[] {
    return graph.edges.map((edge) => {
      const buffered = robustBuffer(toLineString(edge.points), edge.width / 2)
      return {
        id: edge.id,
        fromNode: edge.from,
        toNode: edge.to,
        highway: edge.highway,
        width: edge.width,
        centerline: edge.points,
        polygon: polygonToPoints(buffered),
        length: polylineLength(edge.points),
      }
    })
  }
}

function polylineLength(points: StreetSegment['centerline']): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z)
  }
  return total
}