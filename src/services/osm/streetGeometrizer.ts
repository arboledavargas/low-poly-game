// services/osm/streetGeometrizer.ts
// FASE 3 — Geometrización.
// Convierte el grafo de calles (líneas de grosor cero) en polígonos con volumen:
// "engorda" cada arista con un buffer de ancho/2 y fusiona el resultado con
// UnaryUnionOp para que las intersecciones no se pisen.

import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js'
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js'
import { geometryFactory, toLineString, polygonToPoints } from './jsts.ts'
import type { StreetGraph, StreetPolygon } from './types.ts'

export class StreetGeometrizer {
  geometrize(graph: StreetGraph): StreetPolygon[] {
    if (graph.edges.length === 0) return []

    const buffered = graph.edges.map((edge) => new BufferOp(toLineString(edge.points)).getResultGeometry(edge.width / 2))

    const collection = geometryFactory.createGeometryCollection(buffered)
    const merged = UnaryUnionOp.union(collection)

    const polygons: StreetPolygon[] = []
    for (let i = 0; i < merged.getNumGeometries(); i++) {
      const geom = merged.getGeometryN(i)
      if (geom.getGeometryType() !== 'Polygon') continue
      polygons.push({ points: polygonToPoints(geom) })
    }
    return polygons
  }
}