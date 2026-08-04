// game/components/floor/terrainHeightfield.ts
// Fuente única de la altura del terreno: el heightmap se carga y muestrea una sola vez
// (el mismo resultado lo usa TerrainFloor para la geometría y el spawn del jugador).
import { sampleHeightmap } from './heightmapSampler'
import {
  HEIGHTMAP_URL,
  TERRAIN_WIDTH_M,
  TERRAIN_DEPTH_M,
  TERRAIN_WIDTH_SEGMENTS,
  TERRAIN_DEPTH_SEGMENTS,
  TERRAIN_RELIEF_M,
  TERRAIN_SOURCE_CROP,
} from './terrainConfig'

export interface TerrainHeightfield {
  heights: Float32Array // 0..1, row-major, misma grilla que la geometría del terreno
  gridWidth: number
  gridDepth: number
}

let cached: Promise<TerrainHeightfield> | null = null

export function loadTerrainHeightfield(): Promise<TerrainHeightfield> {
  if (!cached) {
    const gridWidth = TERRAIN_WIDTH_SEGMENTS + 1
    const gridDepth = TERRAIN_DEPTH_SEGMENTS + 1
    cached = sampleHeightmap(HEIGHTMAP_URL, gridWidth, gridDepth, TERRAIN_SOURCE_CROP).then((heights) => ({
      heights,
      gridWidth,
      gridDepth,
    }))
  }
  return cached
}

// El plano del terreno queda centrado en el origen y rotado -90° en X (ver TerrainFloor):
// world.x == local.x, world.z == -local.y, así que la conversión mundo -> grilla es directa.
export function getHeightAtWorld(field: TerrainHeightfield, worldX: number, worldZ: number): number {
  const u = (worldX + TERRAIN_WIDTH_M / 2) / TERRAIN_WIDTH_M
  const v = (worldZ + TERRAIN_DEPTH_M / 2) / TERRAIN_DEPTH_M

  const col = clamp(u, 0, 1) * (field.gridWidth - 1)
  const row = clamp(v, 0, 1) * (field.gridDepth - 1)

  const t = bilinear(field, col, row)
  return t * TERRAIN_RELIEF_M
}

export function getRandomPointOnTerrain(field: TerrainHeightfield): { x: number; y: number; z: number } {
  // margen para no aparecer justo en el borde del mapa
  const margin = 0.1
  const x = lerp(-TERRAIN_WIDTH_M / 2, TERRAIN_WIDTH_M / 2, margin + Math.random() * (1 - margin * 2))
  const z = lerp(-TERRAIN_DEPTH_M / 2, TERRAIN_DEPTH_M / 2, margin + Math.random() * (1 - margin * 2))
  const y = getHeightAtWorld(field, x, z)
  return { x, y, z }
}

function bilinear(field: TerrainHeightfield, col: number, row: number): number {
  const col0 = Math.floor(col)
  const row0 = Math.floor(row)
  const col1 = Math.min(col0 + 1, field.gridWidth - 1)
  const row1 = Math.min(row0 + 1, field.gridDepth - 1)
  const fx = col - col0
  const fy = row - row0

  const h00 = field.heights[row0 * field.gridWidth + col0]
  const h10 = field.heights[row0 * field.gridWidth + col1]
  const h01 = field.heights[row1 * field.gridWidth + col0]
  const h11 = field.heights[row1 * field.gridWidth + col1]

  const top = lerp(h00, h10, fx)
  const bottom = lerp(h01, h11, fx)
  return lerp(top, bottom, fy)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}
