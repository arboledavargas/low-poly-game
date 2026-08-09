// services/city/blackboard.ts
// Black board de la ciudad: estado global (Valtio proxy) donde cada arquitecto
// escribe sus resultados. Es la ÚNICA fuente de verdad; los eventos del bus son
// lightweight y los consumidores resuelven los datos aquí por blockId.
// Los polígonos se guardan SIEMPRE en coordenadas del mundo (X/Z), ya convertidas.

import { proxy, ref } from 'valtio'
import type { Point2D, StreetGraph } from '../geometry/types.ts'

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

export type CityStatus = 'idle' | 'loading' | 'ready' | 'error'

export const cityBlackboard = proxy({
  status: 'idle' as CityStatus,
  // Grafo de calles (fase 2): ÚNICA fuente de verdad para los arquitectos. Lo escribe
  // el proveedor (OsmArchitect) con ref() para que la geometría jsts trabaje sobre el
  // objeto nativo (sin proxy de Valtio sobre nodos/aristas).
  rawGraph: null as StreetGraph | null,
  streets: [] as Point2D[][],
  blocks: [] as BlockBoardEntry[],
  lots: [] as LotBoardEntry[],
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

export function registerStreets(streets: Point2D[][]): void {
  cityBlackboard.streets.push(...streets)
}

// El arquitecto de calles borra su capa antes de regenerarla: los polígonos se
// derivan SIEMPRE del grafo actual, así una re-emisión de 'graph:updated' no acumula.
export function clearStreets(): void {
  cityBlackboard.streets = []
}

// El consumidor de lotes registra los resultados del housing (ya en X/Z mundo).
export function registerLots(blockId: string, lots: Array<Omit<LotBoardEntry, 'lotId' | 'blockId'>>): number {
  let index = 0
  for (const lot of lots) {
    cityBlackboard.lots.push({ ...lot, blockId, lotId: `${blockId}:${index++}` })
  }
  return lots.length
}