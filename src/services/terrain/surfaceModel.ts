// services/terrain/surfaceModel.ts
// Modelo de superficie consultable del terreno: envuelve la rejilla de elevación del
// DEM (en coordenadas locales del juego X/Z) y responde preguntas puntuales sobre ella.
// No hace I/O y no conoce el DEM crudo ni el entorno: es una consulta pura sobre un
// ElevationGrid ya cargado. Es la base sobre la que otros arquitectos (edificios,
// andenes, terrazas futuras) leerán alturas sin transformar el pipeline 2D.
//
// heightAt: elevación bilineal en un punto. Fuera de los bordes se clamp al borde
// (continuidad cerca de la calle); si preferís "sin dato", usa NaN manualmente.
// gradeBetween: pendiente firmada entre dos puntos (a -> b). grade = dy/distance.

import type { Point2D } from '../geometry/types.ts'
import type { ElevationGrid } from './demLoader.ts'
import { httpRangeDemSource } from './rangeSource.ts'
import { loadElevationGrid } from './demLoader.ts'

export interface Grade {
  // Diferencia de elevación entre los puntos (elevación en b − elevación en a), en m.
  dy: number
  // Distancia horizontal entre los puntos, en m.
  distance: number
  // Pendiente normalizada firmada: dy / distance (positiva si sube de a hacia b).
  grade: number
}

export class SurfaceModel {
  private readonly grid: ElevationGrid

  constructor(grid: ElevationGrid) {
    this.grid = grid
  }

  // Elevación (m) en un punto local X/Z del juego, interpolada bilinealmente.
  // Clamp a los bordes de la rejilla: fuera del área, devuelve la elevación del píxel
  // más cercano (el modelo cubre el bbox de las cuadras + margen).
  heightAt(x: number, z: number): number {
    const { data, cols, rows, minX, minZ, step } = this.grid
    const c = clamp((x - minX) / step, 0, cols - 1)
    const r = clamp((z - minZ) / step, 0, rows - 1)

    const c0 = Math.min(cols - 1, Math.floor(c))
    const r0 = Math.min(rows - 1, Math.floor(r))
    const c1 = Math.min(cols - 1, c0 + 1)
    const r1 = Math.min(rows - 1, r0 + 1)
    const fx = c - c0
    const fy = r - r0

    const z00 = data[r0 * cols + c0]
    const z10 = data[r0 * cols + c1]
    const z01 = data[r1 * cols + c0]
    const z11 = data[r1 * cols + c1]
    return z00 * (1 - fx) * (1 - fy) + z10 * fx * (1 - fy) + z01 * (1 - fx) * fy + z11 * fx * fy
  }

  // Pendiente entre dos puntos (a -> b): cuánto sube/baja por metro horizontal.
  gradeBetween(a: Point2D, b: Point2D): Grade {
    const dy = this.heightAt(b.x, b.z) - this.heightAt(a.x, a.z)
    const distance = Math.hypot(b.x - a.x, b.z - a.z)
    return { dy, distance, grade: distance > 1e-6 ? dy / distance : 0 }
  }

  // Metadatos de la rejilla: para construir mallas del suelo o iterar el área.
  size(): { cols: number; rows: number; minX: number; minZ: number; step: number } {
    return {
      cols: this.grid.cols,
      rows: this.grid.rows,
      minX: this.grid.minX,
      minZ: this.grid.minZ,
      step: this.grid.step,
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

// -------- carga memoizada del modelo de superficie (una sola instancia) --------
// La rejilla cubre las cuadras configuradas (BLOCKS) + margen; si se agregan cuadras,
// loadElevationGrid recalculará el bbox automáticamente (ver services/osm/config.ts).
let cached: Promise<SurfaceModel> | null = null

export interface LoadGameSurfaceOptions {
  // Margen alrededor del bbox de las cuadras, en metros del juego. Cubre suficiente
  // relieve para que las capas drapeadas (asfalto/cuadras/lotes) sigan correctamente
  // la pendiente en toda la extensión de las calles. La primera llamada fija el margen.
  margin?: number
}

export function loadGameSurface(options: LoadGameSurfaceOptions = {}): Promise<SurfaceModel> {
  // Margen amplio: cubre el relieve alrededor del área de la ciudad para que el
  // drapeado de las capas sea correcto en toda la extensión de las calles. La primera
  // llamada fija el margen.
  const { margin = 800 } = options
  if (!cached) {
    cached = (async () => {
      const source = await httpRangeDemSource()
      const grid = await loadElevationGrid(source, { margin })
      return new SurfaceModel(grid)
    })().catch((err) => {
      cached = null // fallo de red: permite reintentar en el próximo pedido
      throw err
    })
  }
  return cached
}