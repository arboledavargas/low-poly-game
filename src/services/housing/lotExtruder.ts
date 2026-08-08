// services/housing/lotExtruder.ts
// Fase 3 — Extrusión hacia el Interior.
// Convierte cada segmento de frente (ancho con varianza + profundidad) en un
// cuadrilátero:
//   - gap > 0  → separación lateral: los extremos del frente se meten gap/2 por lado
//     (pasillos laterales, zona rural).
//   - gap = 0  → paredes medianeras perfectas (zona densa).
//   - margin   → retiro frontal: línea de propiedad → fachada.
//   - shape    → 'rectangle' (plano) o 'trapezoid' (el fondo se estrecha un poco).
//   - clip (esquinas) → se conserva solo la mitad del lote determinada por la bisectriz
//     del vértice; así dos lotes de frentes perpendiculares no se pisan.

import { add, clipPolygonToHalfPlane, cross, normalize, scale, sub } from './geometry.ts'
import type { GeneratedLot, LotShape, Point2D, Polygon, SubdivSegment } from './types.ts'
import { unionRings } from './jsts.ts'

export interface ExtrudeParams {
  gap: number
  margin: number
  shape: LotShape
}

export class LotExtruder {
  extrude(segments: SubdivSegment[], depths: Map<SubdivSegment, number>, params: ExtrudeParams): GeneratedLot[] {
    const lots: GeneratedLot[] = []
    let id = 0
    for (const segment of segments) {
      const depth = depths.get(segment) ?? 1
      if (segment.macro && segment.members && segment.members.length > 0) {
        // Macro-lote: cada miembro extruye propio y se unifican en un solo polígono.
        const quads: Polygon[] = []
        for (const member of segment.members) {
          const quad = this.buildQuad(member, depths.get(member) ?? 1, params)
          if (quad) quads.push(quad)
        }
        for (const poly of unionRings(quads)) {
          lots.push({
            id: id++,
            polygon: poly,
            width: segment.width,
            depth,
            area: polygonArea(poly),
            macro: true,
          })
        }
      } else {
        const poly = this.buildQuad(segment, depth, params)
        if (!poly) continue
        lots.push({
          id: id++,
          polygon: poly,
          width: segment.width,
          depth,
          area: polygonArea(poly),
          macro: false,
        })
      }
    }
    return lots
  }

  private buildQuad(segment: SubdivSegment, depth: number, params: ExtrudeParams): Polygon | null {
    const gap = params.gap
    const margin = params.margin

    const along = normalize(sub(segment.b, segment.a))

    // Separación lateral (gap).
    const a = add(segment.a, scale(along, gap / 2))
    const b = sub(segment.b, scale(along, gap / 2))

    // Retiro frontal (margin).
    const frontA = add(a, scale(segment.inward, margin))
    const frontB = add(b, scale(segment.inward, margin))

    // Extrusión a la profundidad.
    const backA = add(frontA, scale(segment.inward, depth))
    const backB = add(frontB, scale(segment.inward, depth))

    let quad: Polygon | null
    if (params.shape === 'trapezoid') {
      const taper = segment.width * 0.15
      quad = close([frontA, frontB, sub(backB, scale(along, taper)), add(backA, scale(along, taper))])
    } else {
      quad = close([frontA, frontB, backB, backA])
    }

    // Recorte de esquina (bisectriz del vértice): cada lote conserva su mitad.
    if (segment.clip) {
      const center = centroidOf(quad)
      const keepPositive = cross(segment.clip.dir, { x: center.x - segment.clip.vertex.x, y: center.y - segment.clip.vertex.y }) >= 0
      quad = clipPolygonToHalfPlane(quad, segment.clip.vertex, segment.clip.dir, keepPositive)
      if (!quad) return null
    }

    return quad
  }
}

function polygonArea(poly: Polygon): number {
  let total = 0
  for (let i = 0; i < poly.length - 1; i++) {
    total += poly[i].x * poly[i + 1].y - poly[i + 1].x * poly[i].y
  }
  return Math.abs(total / 2)
}

function centroidOf(poly: Polygon): Point2D {
  let x = 0
  let y = 0
  const n = Math.max(1, poly.length - 1)
  for (let i = 0; i < n; i++) {
    x += poly[i].x
    y += poly[i].y
  }
  return { x: x / n, y: y / n }
}

function close(poly: Polygon): Polygon {
  const first = poly[0]
  const last = poly[poly.length - 1]
  if (first.x === last.x && first.y === last.y) return poly
  return [...poly, first]
}