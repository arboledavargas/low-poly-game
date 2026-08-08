// services/housing/types.ts
// Contratos del servicio de Parcelación / generación de bloques de casas.
// Implementa la API de `housingBlocks.md`: generateHousingBlock(parcelPolygon, options)
// mediante el algoritmo Perímetro y Extrusión. Coordenadas locales {x, y} (2D puro);
// la cota de altura es responsabilidad de la Fase 2 (road-carber.md).

// Punto del plano en metros (x, y).
export interface Point2D {
  x: number
  y: number
}

// Polígono cerrado (primer punto == último punto) que representa una parcela o un lote.
export type Polygon = Point2D[]

// -------- opciones (tabla de housingBlocks.md) --------

export type InternalLayout = 'solid' | 'backyards' | 'courtyard'
export type CornerHandling = 'wrap' | 'chamfer' | 'split'
export type MergeLocation = 'corner' | 'center-edge' | 'random'
export type LotShape = 'rectangle' | 'trapezoid'
export type StreetEdges = number[] | 'auto'

export interface HousingBlockOptions {
  // Número total de casas/lotes a generar en la manzana. Requerido.
  count: number
  // Separación lateral entre casas. 0 = paredes medianeras (zona densa).
  gap?: number
  // Retiro frontal obligatorio desde la línea de propiedad (la calle) a la fachada.
  margin?: number
  // Varianza en el ancho de los lotes (0.0 a 1.0). 0.0 = anchos idénticos.
  widthVariance?: number
  // Varianza en la profundidad de los lotes (0.0 a 1.0).
  depthVariance?: number
  // Resolución del centro de la manzana.
  internalLayout?: InternalLayout
  // Índices de los vértices del polígono que dan a la calle; 'auto' = todo el perímetro.
  streetEdges?: StreetEdges
  // Tratamiento de esquinas.
  cornerHandling?: CornerHandling
  // Ángulo en grados o alineación automática con el eje principal.
  orientation?: number | 'auto'
  // Forma base de los lotes.
  shape?: LotShape
  // Semilla para la varianza y pseudoaleatoriedad (garantiza reproducibilidad).
  seed?: number | null
  // -------- parámetros avanzados --------
  // Macro-lotes predefinidos (parqueaderos, plazas, comercios): se restan del
  // polígono principal antes de generar las casas.
  anchors?: Polygon[]
  // Fracción de lotes del perímetro (0.0 a 0.5) a fusionar en un macro-lote.
  mergeRatio?: number
  // Dónde ubicar el macro-lote fusionado automáticamente.
  mergeLocation?: MergeLocation
}

// Lote generado: geometría más ancho/profundidad indicativos.
export interface GeneratedLot {
  id: number
  polygon: Polygon
  width: number
  depth: number
  area: number
  macro: boolean
}

export interface HousingBlockMetadata {
  realCoverage: number
  actualCount: number
  avgArea: number
}

export interface HousingBlockResult {
  lots: GeneratedLot[]
  metadata: HousingBlockMetadata
}

// -------- estructuras internas del pipeline (Perímetro y Extrusión) --------

// Anillo del polígono residual sobre el que extruir: contorno exterior + hoyos.
export interface ResidualFace {
  shell: Polygon
  holes: Polygon[]
}

// Borde de parcela que da a la calle (un solo segmento del anillo).
export interface FrontEdge {
  faceIndex: number
  ringIndex: number
  edgeIndex: number
  a: Point2D
  b: Point2D
  length: number
}

// Segmento de frente ya subdividido y con varianza de ancho. Es la unidad que se
// extruye hacia el interior: un cuadrilátero (o pieza de L) por segmento.
export interface SubdivSegment {
  faceIndex: number
  ringIndex: number
  edgeIndex: number
  a: Point2D
  b: Point2D
  width: number
  // Normal unitaria apuntando al interior del área construible (donde se extruye).
  inward: Point2D
  // Segmento ubicado en un vértice con giro del anillo (esquina).
  isCorner: boolean
  cornerVertex?: Point2D
  // Si es una esquina: clip a la mitad correspondiente del bisector del vértice
  // (mata el solapamiento entre los lotes de dos frentes perpendiculares).
  clip?: { vertex: Point2D; dir: Point2D }
  // Si es un macro-lote resultado de una fusión (mergeRatio) con miembros propios.
  macro?: boolean
  members?: SubdivSegment[]
}