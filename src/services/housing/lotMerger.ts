// services/housing/lotMerger.ts
// Fase 1 avanzada (modo automático) — Fusión de Lotes (mergeRatio).
// Cuando no hay anclas definidas a mano, el algoritmo genera el perímetro normal
// y luego fusiona una fracción contigua de segmentos en un solo Macro-lote:
//   - 'corner'     : el macro-lote se arma desde una esquina de la manzana
//     (típico supermercado de barrio),
//   - 'center-edge': se ubica al centro de la cara más larga,
//   - 'random'     : la ubicación la decide la seed.
// Los miembros fusionados extruyen con profundidad de "todo el ancho" en lugar de
// la del layout (ver LotExtruder).

import type { MergeLocation, SubdivSegment } from './types.ts'
import type { SeededRandom } from './seededRandom.ts'

export class LotMerger {
  // Devuelve una lista de segmentos donde el grupo elegido quedó marcado como
  // `macro` con `members` (los segmentos individuales) para extruir en bloque.
  merge(segments: SubdivSegment[], ratio: number, location: MergeLocation, rng: SeededRandom): SubdivSegment[] {
    if (ratio <= 0 || ratio > 0.5) return segments
    if (segments.length === 0) return segments

    const groupSize = Math.max(2, Math.round(segments.length * ratio))
    const start = this.pickStart(segments, location, rng)

    const macro = this.buildMacro(segments, start, groupSize)
    return [...segments.slice(0, start), macro, ...segments.slice(start + groupSize)]
  }

  // Convierte el grupo contiguo [start, start+groupSize) en un segmento macro.
  private buildMacro(segments: SubdivSegment[], start: number, groupSize: number): SubdivSegment {
    const members = segments.slice(start, start + groupSize)
    const representative = members[0]
    const totalWidth = members.reduce((s, m) => s + m.width, 0)
    return {
      ...representative,
      a: members[0].a,
      b: members[members.length - 1].b,
      width: totalWidth,
      isCorner: representative.isCorner,
      macro: true,
      members,
    }
  }

  // Índice inicial del grupo según la ubicación deseada.
  private pickStart(segments: SubdivSegment[], location: MergeLocation, rng: SeededRandom): number {
    if (location === 'corner') {
      // La primera esquina del anillo: el primer segmento isCorner.
      const idx = segments.findIndex((s) => s.isCorner)
      return idx >= 0 ? idx : 0
    }
    if (location === 'center-edge') {
      // Al centro de la cara más larga: aproximamos con el segmento más largo.
      let longest = 0
      let longestWidth = -1
      for (let i = 0; i < segments.length; i++) {
        if (segments[i].width > longestWidth) {
          longestWidth = segments[i].width
          longest = i
        }
      }
      return Math.max(0, longest - Math.floor(segments.length * 0.1))
    }
    return rng.int(segments.length)
  }
}