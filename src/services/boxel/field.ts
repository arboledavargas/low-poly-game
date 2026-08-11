// services/boxel/field.ts
// Campo 3D sparse de materiales, indexado por UNA sola clave BigInt (packing por
// eje). Bounds documentados en types.ts: ±1250 m → ±6250 celdas por eje.
//   px = x + CELL_OFFSET  ∈ [0, 2*CELL_BOUND] ⊆ [0, 2^14)
//   key = px << 28 | py << 14 | pz   (BigInt, 3×14 = 42 bits)
// Fuera del rango, packCell lanza. Usamos BigInt (no Number) porque 2^42 no es
// representable exacto en double y la clave debe ser estable para Map/Set.

import type { BoxelCoord, MaterialId } from './types.ts'
import { CELL_BITS, CELL_BOUND, CELL_MASK, CELL_OFFSET } from './types.ts'

const SHIFT_X = BigInt(CELL_BITS * 2)
const SHIFT_Y = BigInt(CELL_BITS)
const MASK_BIGINT = BigInt(CELL_MASK)

function assertInBounds(v: number, axis: string): number {
  if (v < -CELL_BOUND || v > CELL_BOUND) {
    throw new Error(`boxel: celda ${axis}=${v} fuera de ±${CELL_BOUND}`)
  }
  return v + CELL_OFFSET
}

// Empaqueta una celda entera en una clave única. Unpack = unpackCell.
export function packCell(x: number, y: number, z: number): bigint {
  const px = BigInt(assertInBounds(x, 'x'))
  const py = BigInt(assertInBounds(y, 'y'))
  const pz = BigInt(assertInBounds(z, 'z'))
  return (px << SHIFT_X) | (py << SHIFT_Y) | pz
}

// Desempaqueta la clave en la celda original.
export function unpackCell(key: bigint): BoxelCoord {
  const x = Number((key >> SHIFT_X) & MASK_BIGINT) - CELL_OFFSET
  const y = Number((key >> SHIFT_Y) & MASK_BIGINT) - CELL_OFFSET
  const z = Number(key & MASK_BIGINT) - CELL_OFFSET
  return { x, y, z }
}

export interface FieldCell {
  x: number
  y: number
  z: number
  material: MaterialId
}

// Campo sparse. MaterialId 0 = vacío (nunca se guarda; "get" devuelve 0).
export class Field {
  private cells = new Map<bigint, MaterialId>()

  get size(): number {
    return this.cells.size
  }

  get(x: number, y: number, z: number): MaterialId {
    return this.cells.get(packCell(x, y, z)) ?? 0
  }

  has(x: number, y: number, z: number): boolean {
    return this.cells.has(packCell(x, y, z))
  }

  set(x: number, y: number, z: number, material: MaterialId): void {
    if (material <= 0) {
      this.cells.delete(packCell(x, y, z))
      return
    }
    this.cells.set(packCell(x, y, z), material)
  }

  remove(x: number, y: number, z: number): void {
    this.cells.delete(packCell(x, y, z))
  }

  clear(): void {
    this.cells.clear()
  }

  // Rellena una caja axis-aligned [minX..maxX]×[minY..maxY]×[minZ..maxZ] inclusive.
  fillBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    material: MaterialId,
  ): void {
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          this.set(x, y, z, material)
        }
      }
    }
  }

  *entries(): IterableIterator<FieldCell> {
    for (const [key, material] of this.cells) {
      const { x, y, z } = unpackCell(key)
      yield { x, y, z, material }
    }
  }

  // Bounds (inclusive) de todas las celdas ocupadas; null si está vacío.
  bounds(): { min: BoxelCoord; max: BoxelCoord } | null {
    let min: BoxelCoord | null = null
    let max: BoxelCoord | null = null
    for (const [key] of this.cells) {
      const { x, y, z } = unpackCell(key)
      if (min === null) {
        min = { x, y, z }
        max = { x, y, z }
      } else {
        if (x < min.x) min.x = x
        if (y < min.y) min.y = y
        if (z < min.z) min.z = z
        if (x > max!.x) max!.x = x
        if (y > max!.y) max!.y = y
        if (z > max!.z) max!.z = z
      }
    }
    return min === null ? null : { min, max: max! }
  }
}