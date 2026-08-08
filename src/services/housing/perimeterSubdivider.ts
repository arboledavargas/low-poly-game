// services/housing/perimeterSubdivider.ts
// Fase 2 del pipeline — Subdivisión 1D con Varianza (el problema de los anchos).
// En lugar de dividir cada frente en partes iguales, reparte `count` entre los
// frentes proporcionalmente a su longitud y genera anchos con ruido (widthVariance)
// normalizados para que sumen exactamente la longitud del frente. Así la fachada
// queda orgánica y realista: 3.5m, 4.2m, 5.0m, 3.8m (y no 4-4-4-4).

import { add, leftPerp, normalize, pointInFace, scale, sub } from './geometry.ts'
import type { FrontEdge, Point2D, ResidualFace, SubdivSegment } from './types.ts'
import type { SeededRandom } from './seededRandom.ts'

export class PerimeterSubdivider {
  subdivide(
    faces: ResidualFace[],
    fronts: FrontEdge[],
    count: number,
    rng: SeededRandom,
    widthVariance: number,
  ): SubdivSegment[] {
    if (fronts.length === 0) return []

    const buckets = this.allocateCounts(fronts, count)
    const segments: SubdivSegment[] = []

    for (let i = 0; i < fronts.length; i++) {
      const front = fronts[i]
      const perEdge = buckets[i]

      // Dirección a lo largo del frente y normal interior (hacia el área construible).
      const u = normalize(sub(front.b, front.a))
      const inward = this.interiorNormal(faces, front, u)

      // Anchos con varianza, normalizados a la longitud exacta del frente.
      const widths: number[] = []
      let sum = 0
      const base = front.length / perEdge
      for (let j = 0; j < perEdge; j++) {
        const w = clamp(rng.vary(base, widthVariance), base * 0.4, base * 2.2)
        widths.push(w)
        sum += w
      }
      const scaleFactor = front.length / sum

      // Barrido acumulativo de t ∈ [0,1] a lo largo del frente.
      let t = 0
      for (let j = 0; j < perEdge; j++) {
        const t1 = t + (widths[j] * scaleFactor) / front.length
        const a = add(front.a, scale(sub(front.b, front.a), t))
        const b = add(front.a, scale(sub(front.b, front.a), t1))
        segments.push({
          faceIndex: front.faceIndex,
          ringIndex: front.ringIndex,
          edgeIndex: front.edgeIndex,
          a,
          b,
          width: (widths[j] * scaleFactor),
          inward,
          isCorner: false,
        })
        t = t1
      }
    }
    return segments
  }

  // Normal unitaria que apunta al interior del área construible de la cara:
  // probamos la perpendicular izquierda de la dirección del frente y, si cae fuera,
  // la invertimos. Funciona sin importar el sentido de giro del anillo.
  private interiorNormal(faces: ResidualFace[], front: FrontEdge, u: Point2D): Point2D {
    const left = normalize(leftPerp(u))
    const mid = add(scale(sub(front.b, front.a), 0.5), front.a)
    const probe = add(mid, scale(left, 1e-3))
    const face = faces[front.faceIndex]
    if (pointInFace(probe, face.shell, face.holes)) return left
    return scale(left, -1)
  }

  // Reparte `count` entre los frentes con el método del mayor residuo (exacto en total).
  private allocateCounts(fronts: FrontEdge[], count: number): number[] {
    if (fronts.length === 0) return []
    const totalLength = fronts.reduce((sum, f) => sum + f.length, 0)

    if (count <= fronts.length) {
      // Pocos lotes: uno por frente, empezando por el más largo hasta agotar `count`.
      const resolved = fronts.map(() => 0)
      const chosen = fronts
        .map((f, idx) => ({ idx, len: f.length }))
        .sort((a, b) => b.len - a.len)
        .slice(0, count)
      for (const c of chosen) resolved[c.idx] = 1
      return resolved
    }

    const ideal = fronts.map((f) => (f.length / totalLength) * count)
    // Al menos un lote por frente; si sobra (suma > count), apagar los más cortos.
    const floors = ideal.map((b) => Math.max(1, Math.floor(b)))
    let excess = floors.reduce((s, f) => s + f, 0) - count
    const asc = fronts
      .map((f, idx) => ({ idx, len: f.length }))
      .sort((a, b) => a.len - b.len)
    for (const o of asc) {
      while (excess > 0 && floors[o.idx] > 1) {
        floors[o.idx]--
        excess--
      }
    }

    // Si aún faltan lotes, repartir por el mayor residuo.
    let remaining = count - floors.reduce((s, f) => s + f, 0)
    const fractions = ideal
      .map((b, i) => ({ idx: i, frac: b - Math.floor(b) }))
      .sort((x, y) => y.frac - x.frac)
    while (remaining > 0) {
      for (const f of fractions) {
        if (remaining <= 0) break
        floors[f.idx]++
        remaining--
      }
    }
    return floors
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}