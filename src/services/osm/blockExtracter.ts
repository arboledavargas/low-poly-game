// services/osm/blockExtracter.ts
// FASE 4 — Extracción de cuadras.
// Toma la red de calles (grafos → líneas) y detecta los ciclos/caras cerradas:
//   - Une (node) la red con UnaryUnionOp para partir los cruces,
//   - Polygoniza para obtener los caras (el cont inferior),
//   - Filtra la cara exterior (el "fondo" infinito),
//   - "Encoge" cada cuadra con un buffer negativo (inset) por la mitad del ancho vial.

import Polygonizer from 'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js'
import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js'
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js'
import type { Geometry } from 'jsts/org/locationtech/jts/geom.js'
import { geometryFactory, toLineString, polygonToPoints } from './jsts.ts'
import type { BlockPolygon, StreetGraph } from './types.ts'

export class BlockExtracter {
  private readonly insetMeters: number

  constructor(insetMeters = 2) {
    this.insetMeters = insetMeters
  }

  extract(graph: StreetGraph): BlockPolygon[] {
    if (graph.edges.length === 0) return []

    // 1. Nodear la red: la unión de los trazados parte los cruces.
    const lineStrings = graph.edges.map((e) => toLineString(e.points))
    const collection = geometryFactory.createGeometryCollection(lineStrings)
    const noded = UnaryUnionOp.union(collection)

    // 2. Polygonizar → cada cara cerrada de la red es una cuadra candidata.
    //    jsts NO devuelve una cara exterior infinita: solo las regiones delimitadas.
    const polygonizer = new Polygonizer()
    polygonizer.add(noded)
    const faces = polygonizer.getPolygons() // ArrayList jsts

    // 3. Conservamos toda cara que siga teniendo área útil tras el inset.
    const blocks: BlockPolygon[] = []
    let id = 0
    for (let i = 0; i < faces.size(); i++) {
      const face = faces.get(i) as Geometry
      const inset = new BufferOp(face).getResultGeometry(-this.insetMeters)
      if (inset.getArea() < 1) continue // cuadra demasiado chica tras el inset

      blocks.push({ id: id++, points: polygonToPoints(inset), area: inset.getArea() })
    }
    return blocks
  }
}