// services/osm/types.ts
// Contratos tipados para el área descargada de Overpass (cuadra de Medellín).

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

// Tramo de vía (way de OSM) ya transformado a metros locales.
export interface OSMWay {
  id: number
  tags: Record<string, string>
  nodes: Point2D[]
}

export interface MapArea {
  bounds: OSMBounds
  blockContour: Point2D[] // polígono cerrado del contorno de la cuadra (rectángulo del bbox)
  streets: OSMWay[] // calles de OSM dentro del bbox (opcional en fase B)
}
