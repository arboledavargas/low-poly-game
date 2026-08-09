// services/geometry/blockExtracter.ts
// Extracción de cuadras (antes FASE 4 del pipeline OSM; ahora la ejecuta
// BlockArchitect). Toma la red de calles y detecta los ciclos/caras cerradas:
//   - Nodea la red con una unión robusta (fallback a precisión fija),
//   - Polygoniza para obtener las caras cerradas,
//   - Filtra las caras sin área útil,
//   - "Encoge" cada cuadra con un buffer negativo (inset) por la mitad del ancho vial.
// Obra pura sobre StreetGraph; no conoce OSM.

import Polygonizer from 'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js'
import type { Geometry } from 'jsts/org/locationtech/jts/geom.js'
import { robustUnion, robustBuffer, polygonToPoints, toLineString } from './jsts.ts'
import type { BlockPolygon, StreetGraph } from './types.ts'

export class BlockExtracter {
  private readonly insetMeters: number

  constructor(insetMeters = 2) {
    this.insetMeters = insetMeters
  }

  extract(graph: StreetGraph): BlockPolygon[] {
    if (graph.edges.length === 0) return []

    // 1. Nodear la red: la unión de los trazados parte los cruces.
    const noded = robustUnion(graph.edges.map((e) => toLineString(e.points)))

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
      const inset = robustBuffer(face, -this.insetMeters)
      if (inset.getArea() < 1) continue // cuadra demasiado chica tras el inset

      blocks.push({ id: id++, points: polygonToPoints(inset), area: inset.getArea() })
    }
    return blocks
  }
}