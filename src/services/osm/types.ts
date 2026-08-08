// services/osm/types.ts
// Contratos tipados para el pipeline OSM en 4 fases:
//  1. Extracción cruda (RawOsmData)
//  2. Grafo de calles (StreetGraph)
//  3. Geometrización (StreetPolygon)
//  4. Extracción de cuadras (BlockPolygon)

export interface OSMBounds {
  minLat: number
  minLon: number
  maxLat: number
  maxLon: number
}

// Punto en el plano local del juego (metros, X/Z). No es lat/lon.
export interface Point2D {
  x: number
  z: number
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

// -------- Fase 2: grafo de calles -----

// Tramo de calle entre dos nodos del grafo, con ancho derivado del tipo de vía.
export interface StreetEdge {
  id: string
  from: string
  to: string
  highway: string
  width: number // ancho asignado en metros (según highway)
  points: Point2D[] // geometría en metros locales (incluye extremos y shape points)
}

// Grafo plano de calles: aristas + lookup de nodos.
export interface StreetGraph {
  edges: StreetEdge[]
  nodes: Map<string, Point2D>
}

// -------- Fase 3: geometrización -----

// Polígono de calle "engordada" (lista de vértices cerrada).
export interface StreetPolygon {
  points: Point2D[]
}

// -------- Fase 4: cuadras -----

// Cuadra construible: polígono cerrado ya encogido (inset por el ancho de calles).
export interface BlockPolygon {
  id: number
  points: Point2D[] // cerrado: primer punto == último punto
  area: number // área útil en m²
}

// Salida del pipeline completo para un área.
export interface MapArea {
  bounds: OSMBounds
  blocks: BlockPolygon[]
  streets: StreetPolygon[]
  graph: StreetGraph
}