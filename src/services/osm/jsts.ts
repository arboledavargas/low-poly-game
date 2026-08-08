// services/osm/jsts.ts
// Helpers sobre la librería jsts (Java Topology Suite → JS). Envuelve la creación de
// geometrías y la conversión entre Point2D (x,z del juego) y Coordinate (x,y de jsts).
// Un solo módulo centraliza los imports de jsts para que el resto del pipeline no
// dependa de las rutas profundas de la librería.

import {
  GeometryFactory,
  Coordinate,
  type Geometry,
  type Polygon,
  type MultiPolygon,
} from 'jsts/org/locationtech/jts/geom.js'
import type { Point2D } from './types.ts'

export const geometryFactory = new GeometryFactory()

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