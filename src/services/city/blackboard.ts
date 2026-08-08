// services/city/blackboard.ts
// Black board de la ciudad: estado global (Valtio proxy) donde cada arquitecto
// escribe sus resultados. Es la ÚNICA fuente de verdad; los eventos del bus son
// lightweight y los consumidores resuelven los datos aquí por blockId.
// Los polígonos se guardan SIEMPRE en coordenadas del mundo (X/Z), ya convertidas.

import { proxy } from 'valtio'
import type { Point2D } from '../osm/types.ts'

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
  macro: boolean
}

export type CityStatus = 'idle' | 'loading' | 'ready' | 'error'

export const cityBlackboard = proxy({
  status: 'idle' as CityStatus,
  streets: [] as Point2D[][],
  blocks: [] as BlockBoardEntry[],
  lots: [] as LotBoardEntry[],
})

// -------- helpers de escritura/consulta (mutaciones nativas sobre el proxy) --------

export function getBlock(blockId: string): BlockBoardEntry | undefined {
  return cityBlackboard.blocks.find((b) => b.blockId === blockId)
}

// El productor de bloques deja el resultado del pipeline OSM y emite después.
export function registerBlocks(entries: BlockBoardEntry[]): void {
  cityBlackboard.blocks.push(...entries)
}

export function registerStreets(streets: Point2D[][]): void {
  cityBlackboard.streets.push(...streets)
}

// El consumidor de lotes registra los resultados del housing (ya en X/Z mundo).
export function registerLots(blockId: string, lots: Array<Omit<LotBoardEntry, 'lotId' | 'blockId'>>): number {
  let index = 0
  for (const lot of lots) {
    cityBlackboard.lots.push({ ...lot, blockId, lotId: `${blockId}:${index++}` })
  }
  return lots.length
}