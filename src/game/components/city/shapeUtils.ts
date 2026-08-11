// game/components/city/shapeUtils.ts
// Helpers compartidos de las capas de la ciudad "impresa" sobre el terreno: cotas de
// apilado (lifts) y construcción de geometrías drapeadas (ver services/terrain/drape.ts).
// Cada capa se eleva un poco sobre la anterior para apilar sin z-fighting; las cotas
// son relativas al relieve (baseY ancla el origen en y≈0).

import type { SurfaceModel } from '../../../services/terrain/surfaceModel.ts'

// Asfalto pegado al terreno; subjetes con el mismo DrapeOptions de cada capa.
export const STREET_LIFT = 0.4
// Cuadras construibles sobre el asfalto.
export const BLOCK_LIFT = STREET_LIFT + 0.6
// Lotes (relleno translúcido) sobre las cuadras.
export const LOT_LIFT = BLOCK_LIFT + 0.4
// Contorno de lote algo más arriba que el relleno del lote (sin z-fight).
export const LOT_OUTLINE_LIFT = LOT_LIFT + 0.1
// Eje de calle (línea) flotando sobre el asfalto.
export const STREET_LINE_LIFT = STREET_LIFT + 0.2
// Base de las casas (voxelizadas por MassingLayer): sobre el contorno del lote para
// no z-fighter con el relleno translúcido del lote.
export const MASSING_LIFT = LOT_OUTLINE_LIFT + 0.2

import type { Point2D } from '../../../services/geometry/types.ts'
import { drapePolygon } from '../../../services/terrain/drape.ts'
import type { DrapedGeometry } from '../../../services/terrain/drape.ts'

// Drapea un polígono de la ciudad contra la superficie y lo eleva según `lift`.
export function drapePolygonAt(
  points: readonly Point2D[],
  surface: SurfaceModel,
  baseY: number,
  lift: number,
  fillInterior = false
): DrapedGeometry {
  return drapePolygon(points, surface, { baseY, lift, fillInterior })
}