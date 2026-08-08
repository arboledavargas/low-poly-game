// services/housing/depthResolver.ts
// Fase 3-4 — Extrusión hacia el Centro y Resolución del Centro.
// Para cada segmento lanza un rayo desde su punto medio hacia el interior del área
// construible y mide hasta dónde llega antes de chocar con el borde opuesto (el
// "ancho de la manzana" visto desde ese frente). Con eso y la tipología del centro
// decide la profundidad del lote:
//   - solid      → 0.50 del span (las casas se encuentran en el medio, manzana llena)
//   - backyards  → 0.40 (patios traseros: queda ~20% de vacío central repartido)
//   - courtyard  → 0.30 (patio central compartido grande)
// La varianza de profundidad introduce ruido determinista con la seed.

import { midpoint, nearestBoundary } from './geometry.ts'
import type { InternalLayout, ResidualFace, SubdivSegment } from './types.ts'
import type { SeededRandom } from './seededRandom.ts'

interface EdgeRef {
  a: { x: number; y: number }
  b: { x: number; y: number }
  key: string
}

export class DepthResolver {
  private readonly layoutFactor: number
  private readonly variance: number
  private readonly rng: SeededRandom
  private readonly edges: EdgeRef[]

  constructor(faces: ResidualFace[], layout: InternalLayout, variance: number, rng: SeededRandom) {
    this.layoutFactor = DepthResolver.factorFor(layout)
    this.variance = variance
    this.rng = rng
    this.edges = DepthResolver.collectEdges(faces)
  }

  // Profundidad (en metros) de un segmento. Se calcula una sola vez por segmento
  // y se cachea: la extrusión no depende de valores previos.
  depthFor(segment: SubdivSegment): number {
    const origin = midpoint(segment.a, segment.b)
    const key = `${segment.faceIndex}:${segment.ringIndex}:${segment.edgeIndex}`
    const span = nearestBoundary(origin, segment.inward, this.edges, key, 1e6)

    const noise = 1 + (this.rng.unit() * 2 - 1) * this.variance
    let depth = span * this.layoutFactor * noise
    depth = Math.min(depth, span * 0.95)
    depth = Math.max(depth, 0.5)
    return depth
  }

  // Reutilizado por macro-lotes: profundidad "de borde a borde" (todo el ancho).
  fullSpanFor(segment: SubdivSegment): number {
    const origin = midpoint(segment.a, segment.b)
    const key = `${segment.faceIndex}:${segment.ringIndex}:${segment.edgeIndex}`
    return nearestBoundary(origin, segment.inward, this.edges, key, 1e6)
  }

  private static factorFor(layout: InternalLayout): number {
    switch (layout) {
      case 'solid':
        return 0.5
      case 'courtyard':
        return 0.3
      case 'backyards':
      default:
        return 0.4
    }
  }

  // Todos los bordes de todas las caras (shell + hoyos) para el raycast.
  private static collectEdges(faces: ResidualFace[]): EdgeRef[] {
    const edges: EdgeRef[] = []
    for (let f = 0; f < faces.length; f++) {
      const face = faces[f]
      const rings = [face.shell, ...face.holes]
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r]
        for (let e = 0; e < ring.length - 1; e++) {
          edges.push({ a: ring[e], b: ring[e + 1], key: `${f}:${r}:${e}` })
        }
      }
    }
    return edges
  }
}