// services/housing/index.ts
// API pública del servicio de Parcelación (acercamiento vecinal / aglomerativo).
//   buildHousingBlock(parcelPolygon, options) → { houses, metadata }

export { buildHousingBlock } from './housingFactory.ts'

export type {
  Point2D,
  Polygon,
  House,
  HousingBlockOptions,
  HousingBlockMetadata,
  HousingBlockResult,
} from './types.ts'
export type { ConstraintSet } from './rules.ts'