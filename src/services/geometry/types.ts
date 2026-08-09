// services/geometry/types.ts
// Contratos geométricos puros del mundo (metros X/Z, ya proyectados). No dependen
// de OSM: el mismo grafo puede venir descargado del mapa O determinarse por
// procedimiento (el futuro generador de calles). Se expresan en coordenadas del
// juego: X horizontal, Z profundidad.

// Punto en el plano local del juego (metros, X/Z).
export interface Point2D {
  x: number
  z: number
}

// Tramo de calle entre dos nodos del grafo, con ancho derivado del tipo de vía.
export interface StreetEdge {
  id: string
  from: string
  to: string
  highway: string
  width: number // ancho asignado en metros (según highway)
  points: Point2D[] // geometría en metros locales (incluye extremos y shape points)
}

// Grafo plano de calles: aristas + lookup de nodos. Es la ÚNICA fuente de verdad
// del pipeline: los arquitectos y el futuro generador de calles lo consumen.
export interface StreetGraph {
  edges: StreetEdge[]
  nodes: Map<string, Point2D>
}

// Polígono de calle "engordada" (lista de vértices cerrada).
export interface StreetPolygon {
  points: Point2D[]
}

// Cuadra construible: polígono cerrado ya encogido (inset por el ancho de calles).
export interface BlockPolygon {
  id: number
  points: Point2D[] // cerrado: primer punto == último punto
  area: number // área útil en m²
}