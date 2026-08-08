// services/housing/cornerResolver.ts
// Fase 5 — Resolución de Esquinas.
// Cuando dos frentes de calle se encuentran en un vértice con giro, decide qué
// pasa con los lotes de la esquina:
//   - 'wrap'   (default): los dos lotes se tocan en el vértice, abrazando la esquina.
//   - 'chamfer': se corta el vértice: el frente de cada lote se retira y la esquina
//     queda biselada (el clásico chaflán de bulevares).
//   - 'split'  : el lote de esquina se divide en dos de igual ancho.

import { add, closeRing, cross, length, normalize, scale, sub } from './geometry.ts'
import type { CornerHandling, Point2D, ResidualFace, SubdivSegment } from './types.ts'

export interface CornerInfo {
  vertex: Point2D
  prevLast: SubdivSegment
  nextFirst: SubdivSegment
}

export class CornerResolver {
  apply(segments: SubdivSegment[], faces: ResidualFace[], handling: CornerHandling): SubdivSegment[] {
    const corners = this.findCorners(segments, faces)

    // En todos los modos se resuelve el solape de la esquina con la bisectriz del
    // vértice: cada lote de esquina conserva solo su mitad (los dos juntos "abrazan"
    // la esquina sin pisarse). Esto evita el solapamiento entre frentes cruzados.
    for (const info of corners) this.markBisector(info, faces)

    if (handling === 'chamfer') {
      for (const info of corners) this.chamfer(info)
      return segments
    }
    if (handling === 'split') {
      return this.splitAll(segments, corners)
    }
    // 'wrap' (default): recortado por bisectriz, se tocan en el vértice.
    return segments
  }

  // Asigna a ambos lotes el bisector del vértice como recorte (clip de esquina).
  private markBisector(info: CornerInfo, faces: ResidualFace[]): void {
    const face = faces[info.prevLast.faceIndex]
    const ring = info.prevLast.ringIndex === 0 ? face.shell : face.holes[info.prevLast.ringIndex - 1]
    const closed = closeRing(ring)
    const idx = indexOfVertex(closed, info.vertex)
    const n = closed.length - 1
    const prev = closed[idx === 0 ? n - 1 : idx - 1]
    const next = closed[(idx + 1) % n]

    // Direcciones entrantes al vértice por cada cara.
    const ePrev = normalize(sub(info.vertex, prev))
    const eNext = normalize(sub(next, info.vertex))

    // Bisector del plano interior: eNext - ePrev; cóncavo se invierte.
    let dir = normalize(sub(eNext, ePrev))
    if (cross(ePrev, eNext) < 0) dir = scale(dir, -1)
    if (length(dir) < 1e-6) {
      dir = { x: 0, y: 1 }
    }

    info.prevLast.clip = { vertex: { ...info.vertex }, dir: { ...dir } }
    info.nextFirst.clip = { vertex: { ...info.vertex }, dir: { ...dir } }
  }

  // Localiza, por cada vértice con giro del anillo, el último segmento de la cara
  // anterior y el primero de la siguiente (ambos tocan la esquina).
  private findCorners(
    segments: SubdivSegment[],
    faces: ResidualFace[],
  ): Array<CornerInfo> {
    const firstByEdge = new Map<string, SubdivSegment>()
    const lastByEdge = new Map<string, SubdivSegment>()
    for (const s of segments) {
      const key = `${s.faceIndex}:${s.ringIndex}:${s.edgeIndex}`
      if (!firstByEdge.has(key)) firstByEdge.set(key, s)
      lastByEdge.set(key, s)
    }

    const out: Array<CornerInfo> = []
    for (let f = 0; f < faces.length; f++) {
      const rings = [faces[f].shell, ...faces[f].holes]
      for (let r = 0; r < rings.length; r++) {
        const ring = closeRing(rings[r])
        for (let v = 0; v < ring.length - 1; v++) {
          if (!isBend(ring, v)) continue
          const prevEdge = v === 0 ? ring.length - 2 : v - 1
          const nextEdge = v
          const prevLast = lastByEdge.get(`${f}:${r}:${prevEdge}`)
          const nextFirst = firstByEdge.get(`${f}:${r}:${nextEdge}`)
          if (prevLast && nextFirst) {
            out.push({ vertex: ring[v], prevLast, nextFirst })
          }
        }
      }
    }
    return out
  }

  // Chaflán: retira el extremo que toca el vértice en ambos frentes (bevel).
  private chamfer(info: CornerInfo): void {
    const prev = info.prevLast
    const next = info.nextFirst
    const cut = Math.min(prev.width, next.width) * 0.5

    // prevLast termina en el vértice: su extremo se desliza hacia su `a`.
    const uPrev = normalize(sub(prev.a, prev.b))
    prev.b = add(prev.b, scale(uPrev, cut))

    // nextFirst empieza en el vértice: su extremo se desliza hacia su `b`.
    const uNext = normalize(sub(next.b, next.a))
    next.a = add(next.a, scale(uNext, cut))
  }

  // Split: cada lote de esquina se divide en dos de igual ancho.
  private splitAll(
    segments: SubdivSegment[],
    corners: Array<CornerInfo>,
  ): SubdivSegment[] {
    const toSplit = new WeakSet<SubdivSegment>()
    for (const c of corners) {
      toSplit.add(c.prevLast)
      toSplit.add(c.nextFirst)
    }

    const out: SubdivSegment[] = []
    for (const s of segments) {
      if (!toSplit.has(s)) {
        out.push(s)
        continue
      }
      const mid = add(s.a, scale(sub(s.b, s.a), 0.5))
      const vertex = s.cornerVertex ?? s.b
      const first: SubdivSegment = { ...s, a: s.a, b: mid, width: s.width / 2, isCorner: true, cornerVertex: vertex }
      const second: SubdivSegment = { ...s, a: mid, b: s.b, width: s.width / 2, isCorner: true, cornerVertex: vertex }
      out.push(first, second)
    }
    return out
  }
}

// ¿El vértice v del anillo cerrado es una esquina (giro significativo)?
function isBend(ring: Point2D[], v: number): boolean {
  const a = ring[v === 0 ? ring.length - 2 : v - 1]
  const b = ring[v]
  const c = ring[(v + 1) % (ring.length - 1)]
  return Math.abs(cross(sub(b, a), sub(c, b))) > 1e-6
}

// Índice del vértice en el anillo (primera coincidencia geométrica).
function indexOfVertex(ring: Point2D[], vertex: Point2D): number {
  for (let i = 0; i < ring.length - 1; i++) {
    if (ring[i].x === vertex.x && ring[i].y === vertex.y) return i
  }
  return 0
}