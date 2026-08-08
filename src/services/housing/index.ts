// services/housing/index.ts
// API pública del servicio de Parcelación (housingBlocks.md).
//   generateHousingBlock(parcelPolygon, options) → { lots, metadata }

import { HousingBlockGenerator } from './housingBlockGenerator.ts'
import type { HousingBlockResult, Polygon, HousingBlockOptions } from './types.ts'

export function generateHousingBlock(
  parcelPolygon: Polygon,
  options: HousingBlockOptions,
): HousingBlockResult {
  return new HousingBlockGenerator().generate(parcelPolygon, options)
}

export type {
  Point2D,
  Polygon,
  GeneratedLot,
  HousingBlockOptions,
  HousingBlockMetadata,
  HousingBlockResult,
  InternalLayout,
  CornerHandling,
  MergeLocation,
  LotShape,
  StreetEdges,
} from './types.ts'