// services/osm/types.ts
// Contratos tipados de la fuente de datos OSM (extracción cruda en lat/lon).
// La geometría del mundo (Point2D, StreetGraph, StreetPolygon, BlockPolygon) vive
// en services/geometry/types.ts; aquí SOLO queda lo que describe OSM, no la geometría.

import type { BlockPolygon, StreetGraph, StreetPolygon } from '../geometry/types.ts'

export interface OSMBounds {
  minLat: number
  minLon: number
  maxLat: number
  maxLon: number
}

// -------- Fase 1: extracción cruda -----

// Nodo OSM crudo en lat/lon (CRS geográfico EPSG:4326).
export interface RawNode {
  id: number
  lat: number
  lon: number
}

// Way OSM: una línea con nodos referenciados por id.
export interface RawWay {
  id: number
  tags: Record<string, string>
  nodeIds: number[]
}

// Salida de la Fase 1: datos crudos, sin proyectar.
export interface RawOsmData {
  bounds: OSMBounds
  nodes: RawNode[]
  ways: RawWay[]
}

// Salida del pipeline completo para un área (une geometría del mundo con su bbox).
export interface MapArea {
  bounds: OSMBounds
  blocks: BlockPolygon[]
  streets: StreetPolygon[]
  graph: StreetGraph
}