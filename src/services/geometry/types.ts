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

// Marco local de una casa: el sistema de coordenadas ORIENTADO donde se genera y
// voxeliza el massing. Las casas (lotes de OSM) vienen rotadas respecto a los ejes del
// mundo; si rasterizáramos el polígono rotado sobre la rejilla global del boxel las
// paredes quedarían en "escalones". En cambio cada casa se voxeliza en su propio marco
// y el renderer la coloca en el mundo con position=(originX, 0, originZ) y rotation.y
// = −theta. Y es el up del mundo (no rota).
//   u = dirección del FRENTE de la casa (la arista del lote que mira a la calle; el
//       ancho de fachada uLen), no necesariamente el eje largo del lote.
//   v = perpendicular hacia el INTERIOR del lote (profundidad vLen); la fachada vive
//       en v=0 y los vértices del lote quedan con v ≥ 0.
//   toLocal:  u = cos*dx + sin*dz ;  v = −sin*dx + cos*dz   (dx=x−originX, dz=z−originZ)
//   toWorld:  x = originX + u*cos − v*sin ;  z = originZ + u*sin + v*cos
export interface HouseFrame {
  originX: number // posición del origen local (u=0, v=0) en el mundo
  originZ: number
  cos: number // cos(theta): dirección del eje local u en el mundo
  sin: number // sin(theta)
  uLen: number // ancho local (m): extensión del frente (ancho de la fachada)
  vLen: number // profundidad local (m): extensión del lote hacia el interior
  theta: number // ángulo de rotación (rad) — para el <group rotation={[0, −theta, 0]}>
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

// Segmento de calle con topología: es 1 arista del grafo + su geometría "engordada".
// Cada segmento conserva el id y los nodos extremos de su arista (permite agrupar por
// nodo y detectar intersecciones), su clase de vía y ancho (para materiales y reglas
// de andenes) y su eje axial (para marcas/líneas). El `polygon` es el buffer a
// width/2 — los segmentos quedan SUPERPUESTOS en los cruces; el vestido/partición de
// intersecciones se resuelve en los consumidores (StreetPainter / SidewalkArchitect).
export interface StreetSegment {
  id: string // id del edge fuente (único en el grafo)
  fromNode: string // nodo inicial del tramo
  toNode: string // nodo final del tramo
  highway: string // clase de vía (residential, service, ...)
  width: number // ancho asignado en metros
  centerline: readonly Point2D[] // eje axial = edge.points (para marcas/líneas)
  polygon: readonly Point2D[] // buffer a width/2, cerrado (para asfalto y bordes)
  length: number // m de eje (para reglas por metro)
}

// Cuadra construible: polígono cerrado ya encogido (inset por el ancho de calles).
export interface BlockPolygon {
  id: number
  points: Point2D[] // cerrado: primer punto == último punto
  area: number // área útil en m²
}

// Cruce de calles: un nodo del grafo donde ≥2 segmentos convergen con giro real.
// Objeto de "segundo nivel": no existe en el grafo, se deriva agrupando segmentos por
// nodo compartido (StreetSegment.fromNode/toNode). Un pintor (CrossingPainter) lo
// trata por entidad: empalme de la intersección, pasos de cebra, líneas de pare.
export interface Crossing {
  nodeId: string // id del nodo del grafo donde convergen
  center: Point2D // posición del nodo
  legIds: string[] // segmentos incidentes (StreetSegment.id)
  polygon: Point2D[] // "gorra" del empalme: unión de los buffers incidentes recortada
  // a un disco alrededor del nodo (cerrado). Sobre ella el painter puede pintar la
  // superficie del cruce sin depender de la carpeta global.
}