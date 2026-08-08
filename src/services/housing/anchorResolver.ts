// services/housing/anchorResolver.ts
// Fase 1 avanzada — Sustracción de Macro-lotes (Los "Anclas").
// Antes de generar las casas, resta del polígono de la cuadra los polígonos
// predefinidos (parqueaderos, plazas, comercios grandes). El resultado es el
// "Polígono Residual" (shell + hoyos), sobre el que el resto del pipeline hace
// Perímetro y Extrusión. Los hoyos generan frentes interiores: casas que dan su
// fachada al ancla. Si no hay anclas, devuelve la parcela tal cual.

import { decomposeResidual, subtractAnchors } from './jsts.ts'
import { closeRing } from './geometry.ts'
import type { Polygon, ResidualFace } from './types.ts'

export class AnchorResolver {
  // parcel  — polígono construible (manzana ya encogida por el ancho de calles).
  // anchors — macro-lotes a respetar.
  apply(parcel: Polygon, anchors: Polygon[]): ResidualFace[] {
    if (anchors.length === 0) {
      return [{ shell: closeRing(parcel.map((p) => ({ ...p }))), holes: [] }]
    }

    const residual = subtractAnchors(parcel, anchors)
    return decomposeResidual(residual)
  }
}