// services/geometry/streetGeometrizer.ts
// Fusor de la carpeta asfáltica: une los `polygon` de los segmentos en la superficie
// continua de calle (unión robusta, fallback a precisión fija ante "non-noded
// intersection"). El resultado es la base relleno sobre la que el StreetPainter pinta.
//
// NOTA: hoy no lo llama nadie — con el StreetArchitect publicando segmentos
// (topología), la superficie la derivará el StreetPainter en su fase. Se mantiene
// exportado y alineado a segmentos (decisión B: el streetSegmenter es la fuente única
// de la geometría por arista).

import { geometryFactory, polygonToPoints, robustUnion, toCoordinate } from './jsts.ts'
import type { Geometry } from 'jsts/org/locationtech/jts/geom.js'
import type { StreetPolygon, StreetSegment } from './types.ts'

export class StreetGeometrizer {
  geometrize(segments: StreetSegment[]): StreetPolygon[] {
    if (segments.length === 0) return []

    const merged = robustUnion(segments.map((s) => ringToPolygon(s.polygon)))

    const polygons: StreetPolygon[] = []
    for (let i = 0; i < merged.getNumGeometries(); i++) {
      const geom = merged.getGeometryN(i) as Geometry & { getGeometryType(): string }
      if (geom.getGeometryType() !== 'Polygon') continue
      polygons.push({ points: polygonToPoints(geom) })
    }
    return polygons
  }
}

// Cierra el bucle Point2D (primer punto == último punto) y lo convierte en un
// Polígono jsts para poder unirlo.
function ringToPolygon(ring: StreetSegment['polygon']) {
  return geometryFactory.createPolygon(geometryFactory.createLinearRing(ring.map(toCoordinate)))
}