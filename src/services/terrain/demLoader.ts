// services/terrain/demLoader.ts
// Carga el sub-rect del DEM relevante para las cuadras de la ciudad y lo expone como
// rejilla de elevación en metros LOCALES del juego (X/Z, origen = CITY_REFERENCE).
// Canal: local (x,z) -> lat/lon (inverso de toLocal) -> UTM -> píxel DEM -> bilineal.
// El resultado es un Float32Array row-major desacoplado del archivo y de la proyección:
//   sample(col,row) está en (minX + col*step, minZ + row*step) en coordenadas del juego.
// Solo se lee del disco/subred el sub-rect que cubre (bbox local + margen): nada del
// raster completo. La FUENTE de bytes es responsabilidad del llamador (fetch+Range en el
// navegador, fs en scripts de node) — este módulo es puro y no conoce el entorno.

import { BLOCKS, CITY_REFERENCE } from '../osm/config.ts'
import { makeGeoTransformer } from '../osm/coordinateTransform.ts'
import { toUtmDeg } from './utm.ts'
import { openDemTiff, type ByteSource, type DemRect } from './tiffReader.ts'
import type { Point2D } from '../geometry/types.ts'

const EARTH_RADIUS = 6371000
const DEG_TO_RAD = Math.PI / 180

export interface ElevationGrid {
  // Datos row-major (la fila crece en -Z, o sea hacia el sur). Metros sobre el nivel del mar.
  data: Float32Array
  cols: number
  rows: number
  // Coordenada local del ORIGEN de la rejilla (píxel (0,0) de la rejilla).
  minX: number
  minZ: number
  // Tamaño del píxel de la rejilla, en metros del juego.
  step: number
}

export interface LoadGridOptions {
  // Margen extra alrededor del bbox de las cuadras, en metros del juego.
  margin?: number
  // Tamaño de celda de la rejilla de salida en metros del juego (default = resolución del DEM).
  step?: number
}

const transform = makeGeoTransformer(CITY_REFERENCE)

// Inverso de toLocal (ver coordinateTransform.ts): metros locales -> lat/lon.
// toLocal niega X (para no espejar Este/Oeste en pantalla); la inversa debe negarlo
// también, o el relieve del DEM no coincidiría con las calles.
function toLatLon(p: Point2D): { lat: number; lon: number } {
  const scaleLon = EARTH_RADIUS * Math.cos(CITY_REFERENCE.refLat * DEG_TO_RAD)
  return {
    lat: CITY_REFERENCE.refLat + (p.z / EARTH_RADIUS) / DEG_TO_RAD,
    lon: CITY_REFERENCE.refLon - (p.x / scaleLon) / DEG_TO_RAD,
  }
}

// Bounds en metros locales que cubren todas las cuadras configuradas.
export function blocksLocalBounds(): [Point2D, Point2D] {
  const locals = BLOCKS.map((b) => [
    transform.toLocal(b.minLat, b.minLon),
    transform.toLocal(b.maxLat, b.maxLon),
  ])
  const xs = locals.flatMap(([a, b]) => (a.x < b.x ? [a.x, b.x] : [b.x, a.x]))
  const zs = locals.flatMap(([a, b]) => (a.z < b.z ? [a.z, b.z] : [b.z, a.z]))
  return [
    { x: Math.min(...xs), z: Math.min(...zs) },
    { x: Math.max(...xs), z: Math.max(...zs) },
  ]
}

// Muestreo bilineal sobre un sub-rect ya cargado. Devuelve la elevación (metros).
function sampleRect(rect: DemRect, col: number, row: number): number {
  const { values, cols, rows } = rect
  const c0 = Math.max(0, Math.min(cols - 1, Math.floor(col)))
  const r0 = Math.max(0, Math.min(rows - 1, Math.floor(row)))
  const c1 = Math.min(cols - 1, c0 + 1)
  const r1 = Math.min(rows - 1, r0 + 1)
  const fx = Math.min(1, Math.max(0, col - c0))
  const fy = Math.min(1, Math.max(0, row - r0))
  const z00 = values[r0 * cols + c0]
  const z10 = values[r0 * cols + c1]
  const z01 = values[r1 * cols + c0]
  const z11 = values[r1 * cols + c1]
  return z00 * (1 - fx) * (1 - fy) + z10 * fx * (1 - fy) + z01 * (1 - fx) * fy + z11 * fx * fy
}

// Convierte una coordenada local (x,z) -> posición flotante en el sub-rect DEM.
function localToRectF(rect: DemRect, p: Point2D): { col: number; row: number } {
  const { lat, lon } = toLatLon(p)
  const { easting, northing } = toUtmDeg(lat, lon)
  return {
    col: (easting - rect.minE) / rect.step,
    row: (rect.maxN - northing) / rect.step,
  }
}

export async function loadElevationGrid(source: ByteSource, options: LoadGridOptions = {}): Promise<ElevationGrid> {
  const { margin = 50, step = 12.5 } = options
  const [minP, maxP] = blocksLocalBounds()

  const minX = Math.floor((minP.x - margin) / step) * step
  const minZ = Math.floor((minP.z - margin) / step) * step
  const maxX = Math.ceil((maxP.x + margin) / step) * step
  const maxZ = Math.ceil((maxP.z + margin) / step) * step
  const cols = Math.round((maxX - minX) / step) + 1
  const rows = Math.round((maxZ - minZ) / step) + 1

  // Bbox UTM que contiene la rejilla: convierte sus 4 esquinas locales.
  const utmCorners = [minP, { x: maxP.x, z: minP.z }, { x: minP.x, z: maxP.z }, maxP].map((p) => {
    const { lat, lon } = toLatLon(p)
    return toUtmDeg(lat, lon)
  })
  const minE = Math.min(...utmCorners.map((u) => u.easting)) - margin
  const maxE = Math.max(...utmCorners.map((u) => u.easting)) + margin
  const minN = Math.min(...utmCorners.map((u) => u.northing)) - margin
  const maxN = Math.max(...utmCorners.map((u) => u.northing)) + margin

  const tiff = await openDemTiff(source)
  const rect = await tiff.readUtmRect(minE, maxN, maxE, minN)

  const data = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) {
    const z = minZ + r * step
    for (let c = 0; c < cols; c++) {
      const f = localToRectF(rect, { x: minX + c * step, z })
      data[r * cols + c] = sampleRect(rect, f.col, f.row)
    }
  }
  return { data, cols, rows, minX, minZ, step }
}