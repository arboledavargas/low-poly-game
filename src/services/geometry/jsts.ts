// services/geometry/jsts.ts
// Helpers sobre la librería jsts (Java Topology Suite → JS). Envuelve la creación de
// geometrías y la conversión entre Point2D (x,z del juego) y Coordinate (x,y de jsts).
// Un solo módulo centraliza los imports de jsts para que el resto del pipeline no
// dependa de las rutas profundas de la librería.
//
// Robustez: el overlay flotante de jsts puede fallar con "found non-noded intersection"
// cuando dos bordes casi-paralelos se cruzan en un punto NaN (común en calles reales).
// robustUnion/robustBuffer reintentan el mismo dato reduciendo a precisión fija (1 mm),
// que vuelve determinista el noding.

import {
  GeometryFactory,
  Coordinate,
  PrecisionModel,
  type Geometry,
  type Polygon,
  type MultiPolygon,
} from 'jsts/org/locationtech/jts/geom.js'
import GeometryPrecisionReducer from 'jsts/org/locationtech/jts/precision/GeometryPrecisionReducer.js'
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js'
import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js'
import OverlayOp from 'jsts/org/locationtech/jts/operation/overlay/OverlayOp.js'
import type { Point2D } from './types.ts'

export const geometryFactory = new GeometryFactory()

// Precisión fija de respaldo: escala 1000 → rejilla de 1 mm. Al reducir coordenadas a
// la rejilla, el noding deja de producir puntos NaN y no se lanza la excepción.
// Solo se usa en el camino de fallback (no en el camino feliz).
const fallbackPrecisionModel = new PrecisionModel(1000)
const fallbackPrecisionFactory = new GeometryFactory(fallbackPrecisionModel)

// jsts usa (x, y) en el plano; nuestro mundo usa (x, z) -> jsts.y = Point2D.z.
export function toCoordinate(p: Point2D): Coordinate {
  return new Coordinate(p.x, p.z)
}

// Inverso: extrae un Point2D (x, z) de un Coordinate de jsts.
export function fromCoordinate(c: Coordinate): Point2D {
  return { x: c.x, z: c.y }
}

// Convierte un array de Point2D a un LineString jsts (línea abierta).
export function toLineString(points: Point2D[]): Geometry {
  return geometryFactory.createLineString(points.map(toCoordinate))
}

// Unión robusta de una lista de geometrías. Intenta el camino feliz (precisión
// flotante); si jsts lanza "non-noded intersection", reduce todo a la rejilla de 1 mm
// y reintenta la unión (resultado idéntico a ojo, coordenadas casi iguales).
export function robustUnion(geoms: Geometry[]): Geometry {
  const collection = geometryFactory.createGeometryCollection(geoms)
  try {
    return UnaryUnionOp.union(collection)
  } catch {
    const reduced = geoms.map((g) => GeometryPrecisionReducer.reduce(g, fallbackPrecisionModel))
    return UnaryUnionOp.union(fallbackPrecisionFactory.createGeometryCollection(reduced))
  }
}

// Buffer robusto: igual que above, fallback a precisión fija si el paso falla.
export function robustBuffer(geom: Geometry, distance: number): Geometry {
  try {
    return new BufferOp(geom).getResultGeometry(distance)
  } catch {
    const reduced = GeometryPrecisionReducer.reduce(geom, fallbackPrecisionModel)
    return new BufferOp(reduced).getResultGeometry(distance)
  }
}

// Intersección robusta: same robustez que la unión (fallback a precisión fija ante
// "non-noded intersection"). jsts 2.x no parchea Geometry.prototype (monkey.js no se
// importa); la operación binaria se resuelve por OverlayOp, igual que hace monkey.js.
export function robustIntersection(a: Geometry, b: Geometry): Geometry {
  try {
    return OverlayOp.intersection(a, b)
  } catch {
    const ra = GeometryPrecisionReducer.reduce(a, fallbackPrecisionModel)
    const rb = GeometryPrecisionReducer.reduce(b, fallbackPrecisionModel)
    return OverlayOp.intersection(ra, rb)
  }
}

// Diferencia robusta: resto `b` de `a` (misma robustez/fallback que la intersección).
// La usa BlockExtracter para recalcar las cuadras: cara − superficie de asfalto.
export function robustDifference(a: Geometry, b: Geometry): Geometry {
  try {
    return OverlayOp.difference(a, b)
  } catch {
    const ra = GeometryPrecisionReducer.reduce(a, fallbackPrecisionModel)
    const rb = GeometryPrecisionReducer.reduce(b, fallbackPrecisionModel)
    return OverlayOp.difference(ra, rb)
  }
}

// Convierte un anillo cerrado Point2D (primer punto == último punto) en un Polígono
// jsts. Devuelve `Geometry` (el tipo más amplio) para que los motores lo pasen
// directo a robustUnion/robustBuffer sin fricción con las subclases.
export function ringToPolygon(ring: readonly Point2D[]): Geometry {
  return geometryFactory.createPolygon(geometryFactory.createLinearRing(ring.map(toCoordinate)))
}

// Convierte un polígono jsts a Point2D[] (cerrado). Acepta Polygon o MultiPolygon
// (un buffer negativo sobre una cara cóncava puede partirse en MultiPolygon): en ese
// caso tomamos el componente de mayor área y descartamos los fragmentos pequeños.
export function polygonToPoints(geom: Geometry): Point2D[] {
  const polygons = collectPolygons(geom)
  let best = polygons[0]
  for (const p of polygons) {
    if (p.getArea() > best.getArea()) best = p
  }
  if (!best) return []
  const ring = best.getExteriorRing()
  return ring.getCoordinates().map(fromCoordinate)
}

// jsts no declara getGeometryType en su .d.ts; lo describimos aquí (existe en runtime).
interface JtsTypedGeometry extends Geometry {
  getGeometryType(): string
}

// Normaliza cualquier geometría a una lista de Polygon (desenvuelve MultiPolygon).
function collectPolygons(geom: Geometry): Polygon[] {
  const typed = geom as JtsTypedGeometry
  if (typed.getGeometryType() === 'Polygon') return [geom as unknown as Polygon]
  if (typed.getGeometryType() === 'MultiPolygon') {
    const mp = geom as unknown as MultiPolygon
    const out: Polygon[] = []
    for (let i = 0; i < mp.getNumGeometries(); i++) {
      const g = mp.getGeometryN(i) as JtsTypedGeometry
      if (g.getGeometryType() === 'Polygon') out.push(g as unknown as Polygon)
    }
    return out
  }
  return []
}

export type { Geometry, Polygon, MultiPolygon }
export { GeometryFactory }