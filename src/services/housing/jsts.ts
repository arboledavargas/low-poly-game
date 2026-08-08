// services/housing/jsts.ts
// Envoltorio jsts para las dos operaciones booleanas del servicio:
//   - sustracción de anclas: parcela MENOS macro-lotes → Polígono Residual,
//   - fusión de lotes (mergeRatio): unión de cuadriláteros contiguos.
// Centraliza los imports profundos de jsts y la conversión Point2D ↔ Coordinate.
//
// IMPORTANTE (verificado experimentalmente): jsts 2.x no expone `.difference()`
// en Geometry; hay que pasar por `OverlayOp.overlayOp(a, b, OverlayOp.DIFFERENCE)`
// y crear el polígono con `factory.createPolygon(coords)` (no con LinearRing manual).

import {
  GeometryFactory,
  Coordinate,
  PrecisionModel,
  type Geometry,
  type Polygon as JtsPolygon,
} from 'jsts/org/locationtech/jts/geom.js'
import OverlayOp from 'jsts/org/locationtech/jts/operation/overlay/OverlayOp.js'
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js'
import GeometryPrecisionReducer from 'jsts/org/locationtech/jts/precision/GeometryPrecisionReducer.js'
import type { Point2D, Polygon } from './types.ts'
import type { ResidualFace } from './types.ts'

export const geometryFactory = new GeometryFactory()

// Precisión fija de respaldo (1 mm): mismo patrón que en el servicio OSM. El overlay
// flotante de jsts falla con "found non-noded intersection" cuando dos bordes
// casi-paralelos se cruzan en un punto NaN; reducir a la rejilla vuelve determinista
// el noding. Solo se usa en el camino de fallback.
const fallbackPrecisionModel = new PrecisionModel(1000)
const fallbackPrecisionFactory = new GeometryFactory(fallbackPrecisionModel)

// jsts usa (x, y); aquí el plano del servicio NO invierte ejes (el housing es 2D puro).
function toCoordinate(p: Point2D): Coordinate {
  return new Coordinate(p.x, p.y)
}

function fromCoordinate(c: Coordinate): Point2D {
  return { x: c.x, y: c.y }
}

// jsts no declara getGeometryType/getNumGeometries/getGeometryN en su .d.ts
// (existen en runtime); los describimos aquí.
interface JtsTypedGeometry extends Geometry {
  getGeometryType(): string
  getNumGeometries(): number
  getGeometryN(i: number): this
}

// Parcela o lote Point2D[] → Polygon jsts (anillo cerrado, incluye punto de cierre).
export function toPolygon(coords: Polygon): JtsPolygon {
  return geometryFactory.createPolygon(coords.map(toCoordinate))
}

// Descompone cualquier geometría jsts (Polygon / MultiPolygon / GeometryCollection)
// en caras "shell + hoyos" del Polígono Residual que entiende el pipeline.
// en caras "shell + hoyos" del Polígono Residual que entiende el pipeline.
export function decomposeResidual(geometry: Geometry): ResidualFace[] {
  const typed = geometry as JtsTypedGeometry
  const type = typed.getGeometryType()
  if (type === 'Polygon') {
    const face = faceFromPolygon(geometry as unknown as JtsPolygon)
    return face ? [face] : []
  }
  if (type === 'MultiPolygon' || type === 'GeometryCollection') {
    const faces: ResidualFace[] = []
    for (let i = 0; i < typed.getNumGeometries(); i++) {
      faces.push(...decomposeResidual(typed.getGeometryN(i)))
    }
    return faces
  }
  return []
}

function faceFromPolygon(p: JtsPolygon): ResidualFace | null {
  const shell = p.getExteriorRing().getCoordinates().map(fromCoordinate)
  if (shell.length < 4) return null
  const holes: Polygon[] = []
  for (let i = 0; i < p.getNumInteriorRing(); i++) {
    const hole = p.getInteriorRingN(i).getCoordinates().map(fromCoordinate)
    if (hole.length >= 4) holes.push(hole)
  }
  return { shell, holes }
}

// Polígono de la parcela menos todos los anchors (sustracción booleana sucesiva).
// `OverlayOp` también viene sin tipos completos en jsts 2.x: lo casteamos.
// Cada resta usa el overlay robusto (fallback a precisión fija).
export function subtractAnchors(parcel: Polygon, anchors: Polygon[]): Geometry {
  let result: Geometry = toPolygon(parcel) as unknown as Geometry
  for (const anchor of anchors) {
    result = robustOverlay(result, toPolygon(anchor) as unknown as Geometry, OverlayOp.DIFFERENCE)
  }
  return result
}

// Operaciones booleanas robustas: intentan primero en precisión flotante; si jsts
// lanza "found non-noded intersection" (bordes casi-paralelos → punto NaN), reducen
// los operandos a una rejilla de 1 mm y reintentan (patrón del servicio OSM).

function overlay(a: Geometry, b: Geometry, op: number): Geometry {
  return (OverlayOp as unknown as {
    overlayOp(a: Geometry, b: Geometry, op: number): Geometry
  }).overlayOp(a, b, op)
}

function robustOverlay(a: Geometry, b: Geometry, op: number): Geometry {
  try {
    return overlay(a, b, op)
  } catch {
    return overlay(
      GeometryPrecisionReducer.reduce(a, fallbackPrecisionModel),
      GeometryPrecisionReducer.reduce(b, fallbackPrecisionModel),
      op,
    )
  }
}

function robustUnion(geoms: Geometry[]): Geometry {
  try {
    return UnaryUnionOp.union(geometryFactory.createGeometryCollection(geoms))
  } catch {
    return UnaryUnionOp.union(
      fallbackPrecisionFactory.createGeometryCollection(
        geoms.map((g) => GeometryPrecisionReducer.reduce(g, fallbackPrecisionModel)),
      ),
    )
  }
}

// Unión de cuadriláteros vecinos (un macro-lote fusionado). Devuelve los anillos
// cerrados resultantes (puede haber varios si no hay continuidad).
export function unionRings(polygons: Polygon[]): Polygon[] {
  if (polygons.length === 0) return []
  const merged = robustUnion(polygons.map((p) => toPolygon(p) as unknown as Geometry))
  return decomposeResidual(merged).map((face) => face.shell)
}

// Elimina el solapamiento entre lotes: cada pieza se resta contra las ya aceptadas
// (en beneficio de la primera). Garantiza un mosaic sin pisarse aun cuando frentes
// perpendiculares alcanzan la misma zona de esquina. Devuelve los polígonos finales
// ya deduplicados (descartando los que quedan vacíos).
export function carveOverlaps(polygons: Polygon[]): Polygon[] {
  const accepted: Geometry[] = []
  const result: Polygon[] = []

  for (const poly of polygons) {
    let geom: Geometry = toPolygon(poly) as unknown as Geometry
    for (const prev of accepted) {
      geom = robustOverlay(geom, prev, OverlayOp.DIFFERENCE)
      if ((geom as unknown as { isEmpty(): boolean }).isEmpty()) break
    }
    const parts = decomposeResidual(geom)
    for (const part of parts) {
      if (part.shell.length < 4) continue
      result.push(part.shell)
      accepted.push(toPolygon(part.shell) as unknown as Geometry)
    }
  }
  return result
}