// services/city/adapter.ts
// Conversión de coordenadas entre los dos servicios:
//   - OSM / mundo:  Point2D { x, z }
//   - housing:      Point2D { x, y }
// El blackboard almacena SIEMPRE { x, z } (mundo); el housing solo las usa
// internamente como { x, y } y se reconvierte al escribir resultados.

import type { Point2D as WorldPoint } from '../geometry/types.ts'
import type { Point2D as HousingPoint, Polygon as HousingPolygon } from '../housing/types.ts'

export function toHousing(points: WorldPoint[]): HousingPolygon {
  return points.map((p) => ({ x: p.x, y: p.z }))
}

export function toWorld(points: HousingPoint[]): WorldPoint[] {
  return points.map((p) => ({ x: p.x, z: p.y }))
}