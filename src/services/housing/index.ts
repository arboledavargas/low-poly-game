// services/housing/index.ts
// API pública del servicio de Parcelación (acercamiento vecinal / aglomerativo).
//   generateHousingBlock(parcelPolygon, options) → { houses, metadata }

import { NeighborGrowth } from './neighborGrowth'
import { area } from './geometry'
import type { HousingBlockOptions, HousingBlockResult, Polygon } from './types'

export function generateHousingBlock(parcelPolygon: Polygon, options: HousingBlockOptions): HousingBlockResult {
  const houses = new NeighborGrowth().generate(parcelPolygon, options)
  const totalArea = houses.reduce((sum, house) => sum + house.area, 0)
  const parcelArea = area(parcelPolygon)
  return {
    houses,
    metadata: {
      actualCount: houses.length,
      avgArea: houses.length > 0 ? totalArea / houses.length : 0,
      realCoverage: parcelArea > 0 ? Math.min(1, totalArea / parcelArea) : 0,
    },
  }
}

export type {
  Point2D,
  Polygon,
  House,
  HousingBlockOptions,
  HousingBlockMetadata,
  HousingBlockResult,
} from './types'