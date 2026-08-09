// services/geometry/blockExtracter.ts
// Extracción de cuadras (antes FASE 4 del pipeline OSM; ahora la ejecuta
// BlockArchitect). Toma la red de calles y detecta las caras cerradas:
//   - Nodea la red con una unión robusta (fallback a precisión fija),
//   - Polygoniza las CENTRELINES para obtener las caras cerradas,
//   - Recorta cada cara con el ASFALTO: cara − superficie de calles engordadas.
// El retiro es VARIABLE por arista: cada calle se hace valer por su propio ancho
// real (width/2 de cada vía adyacente), así una primaria de 9m nunca invade la
// cuadra como haría el viejo inset fijo de 2m. Las cuadras y el asfalto pintado
// comparten el mismo dato: no se solapan por construcción.
// Obra pura sobre StreetGraph; no conoce OSM.

import Polygonizer from 'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js'
import type { Geometry } from 'jsts/org/locationtech/jts/geom.js'
import { robustUnion, robustBuffer, robustDifference, polygonToPoints, toLineString } from './jsts.ts'
import type { BlockPolygon, StreetGraph } from './types.ts'

export class BlockExtracter {
  extract(graph: StreetGraph): BlockPolygon[] {
    if (graph.edges.length === 0) return []

    // 1. Nodear la red de centrelines: la unión de los trazados parte los cruces.
    const noded = robustUnion(graph.edges.map((e) => toLineString(e.points)))

    // 2. Polygonizar las centrelines → cada cara cerrada es una cuadra candidata.
    //    jsts NO devuelve una cara exterior infinita: solo las regiones delimitadas.
    const polygonizer = new Polygonizer()
    polygonizer.add(noded)
    const faces = polygonizer.getPolygons() // ArrayList jsts

    // 3. Superficie de asfalto: unión de cada calle engordada a su ancho/2. Es el
    //    misMO dato que pinta StreetPainter: al restarlo, cuadra y asfalto se
    //    complementan sin solaparse jamás, con retiro variable por vía adyacente.
    const asphalt = robustUnion(graph.edges.map((e) => robustBuffer(toLineString(e.points), e.width / 2)))

    // 4. Cuadra = cara − asfalto; descartamos las que pierden área útil en el recorte.
    const blocks: BlockPolygon[] = []
    let id = 0
    for (let i = 0; i < faces.size(); i++) {
      const face = faces.get(i) as Geometry
      const cleared = robustDifference(face, asphalt)
      if (cleared.getArea() < 1) continue // sin área construible

      blocks.push({ id: id++, points: polygonToPoints(cleared), area: cleared.getArea() })
    }
    return blocks
  }
}