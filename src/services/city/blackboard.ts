// services/city/blackboard.ts
// Black board de la ciudad: estado global (Valtio proxy) donde cada arquitecto
// escribe sus resultados. Es la ÚNICA fuente de verdad; los eventos del bus son
// lightweight y los consumidores resuelven los datos aquí por blockId.
// Los polígonos se guardan SIEMPRE en coordenadas del mundo (X/Z), ya convertidas.

import { proxy, ref } from 'valtio'
import type { HouseFrame, Point2D, StreetGraph, StreetSegment } from '../geometry/types.ts'
import type { HouseFacade } from '../recipes/types.ts'

export interface BlockBoardEntry {
  blockId: string
  polygon: Point2D[] // cerrado, X/Z mundo
  area: number
}

export interface LotBoardEntry {
  lotId: string
  blockId: string
  polygon: Point2D[] // cerrado, X/Z mundo
  area: number
}

export interface CrossingBoardEntry {
  crossingId: string // key global (ej. "c:4321")
  nodeId: string // nodo del grafo donde convergen
  center: Point2D // posición del cruce
  legIds: string[] // segmentos incidentes (StreetSegment.id)
  polygon: Point2D[] // gorra del empalme (cerrado), para pintar el cruce por entidad
}

// Acera (ander/andén) de una manzana: la franja de asfalto que rodea el bloque y que
// se sustrae ANTES de lotificar. `buildablePolygon` es lo que queda del bloque tras
// quitar la acera — la superficie neta que consume el housing. Cuando no hay acera
// (bloque demasiado chico para una franja útil), podbe ser el bloque completo.
export interface SidewalkBoardEntry {
  sidewalkId: string // key global (ej. "a0:12:sw")
  blockId: string // bloque del que se extrajo la acera
  buildablePolygon: Point2D[] // cerrado, X/Z mundo: bloque neto para el housing
  buildableArea: number // área neta en m²
}

// Zona funcional de la casa derivada por FunctionalZonesArchitect con la shape grammar.
// De momento solo hay footprints (caso simple: la casa ocupa TODO el lote); el tipo
// FunZone discriminará cuando existan setback delantero, patio trasero, etc.
// `derivedAt` guarda el símbolo auspidor para debug/UI (ej. "Footprint").
export interface FunctionalZoneBoardEntry {
  zoneId: string // key global (ej. "a0:3:0:fp")
  lotId: string // lote del que se extrajo la zona
  blockId: string // bloque padre (facilita agrupar la UI)
  kind: 'footprint' // hoy solo footprint; crecerá: 'setback-front' | 'yard' | ...
  polygon: Point2D[] // cerrado, X/Z mundo
  area: number // m²
}

// Piso materializado por MassingArchitect (estructura 3D de la casa). El `polygon`
// está en u/v LOCALES del marco de la casa (no en X/Z del mundo).
export interface MassingFloor {
  index: number // 0 = planta baja
  polygon: Point2D[] // cerrado, u/v local del marco
  baseY: number // base del piso en Y mundo (0 = nivel del lote)
  topY: number // techo del piso
  height: number // altura del piso (m)
  area: number // m²
}

// Estructura volumétrica de UNA casa, derivada del footprint por una RECIPE del
// catálogo (ver recipes/). Publica pisos + fachada (puerta/ventanas) para que el
// renderer los dibuje. Todo está en el MARCO LOCAL de la casa (`frame`): el voxelizer
// rasteriza sin transformar y el renderer coloca la malla con `position=frame.origin`
// + `rotation.y = −frame.theta`. `derivedAt` conserva el símbolo raíz ("Building").
export interface MassingBoardEntry {
  massingId: string // key global (ej. "a0:3:0:fp:m")
  footprintId: string // footprint del que se derivó
  lotId: string
  blockId: string
  recipeId: string // id de la recipe que produjo el massing
  frame: HouseFrame // marco local (origen mundo + orientación) de la casa
  floors: MassingFloor[] // polígonos en u/v local
  facade: HouseFacade // muro frontal con puerta/ventanas (0 dims = muro ciego)
}

export type CityStatus = 'idle' | 'loading' | 'ready' | 'error'

export const cityBlackboard = proxy({
  status: 'idle' as CityStatus,
  // Grafo de calles (fase 2): ÚNICA fuente de verdad para los arquitectos. Lo escribe
  // el proveedor (OsmArchitect) con ref() para que la geometría jsts trabaje sobre el
  // objeto nativo (sin proxy de Valtio sobre nodos/aristas).
  rawGraph: null as StreetGraph | null,
  // Segmentos topológicos de calle (por arista del grafo). Los publica StreetArchitect;
  // la superficie continua de asfalto la derivará StreetPainter (unión de estos).
  streetSegments: [] as StreetSegment[],
  crossings: [] as CrossingBoardEntry[],
  blocks: [] as BlockBoardEntry[],
  lots: [] as LotBoardEntry[],
  sidewalks: [] as SidewalkBoardEntry[],
  functionalZones: [] as FunctionalZoneBoardEntry[],
  massings: [] as MassingBoardEntry[],
})

// -------- helpers de escritura/consulta (mutaciones nativas sobre el proxy) --------

export function getBlock(blockId: string): BlockBoardEntry | undefined {
  return cityBlackboard.blocks.find((b) => b.blockId === blockId)
}

// El proveedor publica el grafo: primero se ESCRIBE, DESPUÉS se emite 'graph:updated'.
// ref() mantiene el objeto nativo (sin que Valtio proxee nodos/aristas que recorre jsts).
export function updateRawGraph(graph: StreetGraph | null): void {
  cityBlackboard.rawGraph = graph === null ? null : ref(graph)
}

// El productor de bloques deja el resultado del pipeline OSM y emite después.
export function registerBlocks(entries: BlockBoardEntry[]): void {
  cityBlackboard.blocks.push(...entries)
}

// El arquitecto de calles publica los segmentos topológicos y borra su capa antes de
// regenerarla: se derivan SIEMPRE del grafo actual, así una re-emisión de
// 'graph:updated' no acumula segmentos duplicados.
export function registerStreetSegments(segments: StreetSegment[]): void {
  cityBlackboard.streetSegments.push(...segments)
}

export function clearStreetSegments(): void {
  cityBlackboard.streetSegments = []
}

// El arquitecto de cruces publica sus entidades derivadas (agrupa segmentos por nodo)
// y borra su capa antes de regenerarla, como el resto de arquitectos.
export function registerCrossings(entries: CrossingBoardEntry[]): void {
  cityBlackboard.crossings.push(...entries)
}

export function clearCrossings(): void {
  cityBlackboard.crossings = []
}

// El consumidor de lotes registra los resultados del housing (ya en X/Z mundo).
export function registerLots(blockId: string, lots: Array<Omit<LotBoardEntry, 'lotId' | 'blockId'>>): number {
  let index = 0
  for (const lot of lots) {
    cityBlackboard.lots.push({ ...lot, blockId, lotId: `${blockId}:${index++}` })
  }
  return lots.length
}

// El arquitecto de aceras publica el bloque neto (ya con la franja de asera restada).
// Se registra SIEMPRE el buildablePolygon, incluso si no hay asera (coincide con el
// bloque en ese caso): así el housing consume una sola fuente.
export function registerSidewalk(entry: SidewalkBoardEntry): void {
  cityBlackboard.sidewalks.push(entry)
}

export function getSidewalk(blockId: string): SidewalkBoardEntry | undefined {
  return cityBlackboard.sidewalks.find((s) => s.blockId === blockId)
}

// El arquitecto de zonas funcionales publica cada zona derivada (por ahora footprints).
export function registerFunctionalZone(entry: FunctionalZoneBoardEntry): void {
  cityBlackboard.functionalZones.push(entry)
}

export function getFunctionalZone(zoneId: string): FunctionalZoneBoardEntry | undefined {
  return cityBlackboard.functionalZones.find((z) => z.zoneId === zoneId)
}

// El arquitecto de massing publica la estructura 3D de cada casa (pisos por footprint).
export function registerMassing(entry: MassingBoardEntry): void {
  cityBlackboard.massings.push(entry)
}

export function getMassing(massingId: string): MassingBoardEntry | undefined {
  return cityBlackboard.massings.find((m) => m.massingId === massingId)
}