// services/city/housingConfig.ts
// Política de parcelación automática del HousingArchitect:
//   - `count` se deriva del área del bloque (hint de block:generated): área / m²PorLote,
//   - `seed` se deriva del blockId (hash determinista) para reproducibilidad por cuadra.
// Opciones base configurables aquí (una sola palanca por manzana).

import type { HousingBlockOptions } from '../housing/types.ts'

export interface HousingPolicy {
  // m² netos de bloque por cada lote a generar.
  squareMetersPerLot: number
  minCount: number
  maxCount: number
  // Opciones que se aplican a TODAS las cuadras (seed/count se sobrescriben).
  base: Omit<HousingBlockOptions, 'count' | 'seed'>
}

export const HOUSING_POLICY: HousingPolicy = {
  squareMetersPerLot: 150,
  minCount: 2,
  maxCount: 24,
  base: {
    gap: 0,
    margin: 2,
    widthVariance: 0.25,
    depthVariance: 0.1,
    internalLayout: 'backyards',
    cornerHandling: 'wrap',
    shape: 'rectangle',
  },
}

// Opciones finales por bloque. `blockId` garantiza el mismo reparto cada ejecución.
export function housingOptionsFor(areaM2: number, blockId: string): HousingBlockOptions {
  const count = Math.max(
    HOUSING_POLICY.minCount,
    Math.min(HOUSING_POLICY.maxCount, Math.round(areaM2 / HOUSING_POLICY.squareMetersPerLot)),
  )
  return {
    ...HOUSING_POLICY.base,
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