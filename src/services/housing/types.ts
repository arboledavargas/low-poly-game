// services/housing/types.ts
// Contratos del servicio de Parcelación "vecinal" (barrio aglomerativo).
// Un bloque se llena casa por casa, cada hogar decide SOLO con información local;
// nadie reparte nada a nivel global. Coordenadas {x, y} (2D puro en metros).

export interface Point2D {
  x: number
  y: number
}

// Polígono cerrado (primer punto == último punto) que representa la parcela o casa.
export type Polygon = Point2D[]

export interface HousingBlockOptions {
  // Hogares que intentan construir en esta cuadra. No es un mínimo: un hogar puede
  // decidir "no construir" si el espacio libre de frente/profundidad es insuficiente.
  count: number
  // Semilla determinística: mismo bloque + misma seed → mismo vecindario.
  seed?: number | null
  // Separación lateral entre casas (retiro de medio lado). 0 = paredes medianeras.
  gap?: number
}

// Casa/lote construido.
export interface House {
  id: number
  polygon: Polygon
  width: number
  depth: number
  area: number
}

export interface HousingBlockMetadata {
  actualCount: number
  avgArea: number
  realCoverage: number
}

export interface HousingBlockResult {
  houses: House[]
  metadata: HousingBlockMetadata
}