// services/geometry/streetGeometrizer.ts
// Geometrización del grafo de calles (antes FASE 3 del pipeline OSM; ahora la
// ejecuta StreetArchitect). Convierte el grafo (líneas de grosor cero) en
// polígonos con volumen: "engorda" cada arista con un buffer de ancho/2 y fusiona
// el resultado con una unión robusta (fallback a precisión fija ante
// "non-noded intersection"). Obra pura sobre StreetGraph; no conoce OSM.

import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js'
import { robustUnion, toLineString, polygonToPoints } from './jsts.ts'
import type { Geometry } from 'jsts/org/locationtech/jts/geom.js'
import type { StreetGraph, StreetPolygon } from './types.ts'

export class StreetGeometrizer {
  geometrize(graph: StreetGraph): StreetPolygon[] {
    if (graph.edges.length === 0) return []

    const buffered = graph.edges.map((edge) => new BufferOp(toLineString(edge.points)).getResultGeometry(edge.width / 2))
    const merged = robustUnion(buffered)

    const polygons: StreetPolygon[] = []
    for (let i = 0; i < merged.getNumGeometries(); i++) {
      const geom = merged.getGeometryN(i) as Geometry & { getGeometryType(): string }
      if (geom.getGeometryType() !== 'Polygon') continue
      polygons.push({ points: polygonToPoints(geom) })
    }
    return polygons
  }
}