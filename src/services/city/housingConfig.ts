// services/city/housingConfig.ts
// Política de parcelación automática del HousingArchitect (acercamiento vecinal):
//   - `count` se deriva del área del bloque (hint de block:generated): área / m²PorLote
//   - `seed` se deriva del blockId (hash determinista) para reproducibilidad por cuadra.
// La política es mínima: densidad + límites; el resto lo decide cada hogar localmente.

import type { HousingBlockOptions } from '../housing/types.ts'

export interface HousingPolicy {
  // m² netos de bloque por cada hogar a intentar construir.
  squareMetersPerLot: number
  minCount: number
  maxCount: number
}

export const HOUSING_POLICY: HousingPolicy = {
  squareMetersPerLot: 120,
  minCount: 6,
  maxCount: 60,
}

// Opciones finales por bloque. `blockId` garantiza el mismo vecindario cada ejecución.
export function housingOptionsFor(areaM2: number, blockId: string): HousingBlockOptions {
  const count = Math.max(
    HOUSING_POLICY.minCount,
    Math.min(HOUSING_POLICY.maxCount, Math.round(areaM2 / HOUSING_POLICY.squareMetersPerLot)),
  )
  return {
    count,
    seed: hashString(blockId),
  }
}

// Hash simple de string → uint32 (FNV-1a) para semillas deterministas.
export function hashString(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}