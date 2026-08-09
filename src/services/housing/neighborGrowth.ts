// services/housing/neighborGrowth.ts
// Motor de "vecindario": la ciudad crececasa a casa, como en la vida real.
// PRINCIPIO: ninguna decisión es global. Cada hogar se decide SOLO con lo que ve a
// su alrededor: la pared del vecino que ya construyó, su acceso a la calle y el
// tope que encuentra en su propia retaguardia. No hay reparto de lotes ni operaciones
// booleanas; incluso puede decidir "no construir" si el espacio no le alcanza.
//
// El orden de construcción (oleadas sobre la frontera de la manzana) es local y
// determinista; con la seed de la cuadra, mismo bloque + misma seed = mismo barrio.

import { add, area, cross, dot, length, midpoint, normalize, pointInRing, raySegmentHit, scale, sub } from './geometry'
import { SeededRandom } from './seededRandom'
import type { House, HousingBlockOptions, Point2D, Polygon } from './types'

const MIN_FRONT = 6 // frente mínima (m) para poder construir
const MIN_DEPTH = 4 // profundidad mínima (m) para que valga la pena
const MAX_DEPTH = 26 // tope: la casa no se estira más allá de esto
const BASE_FRONT = 9 // frente típico de un hogar (promedio hacia la calle)
const FRONT_VARIANCE = 0.3 // frente real: base ± 30% con ruido vecinal
const MAX_DEPTH_RATIO = 2.2 // "caja de zapatos": fondo nunca mayor a 2.2× el frente
const BACK_RATIO = 0.85 // el hogar ocupa el 85% de la profundidad que mide
const BACK_VARIANCE = 0.12
const CORNER_DEPTH_RATIO = 0.55 // la casa de esquina sale más corta, como en la realidad
const OVERLAP_SHRINK = 0.7 // si toca un vecino, la casa se encoje en profundidad
const MAX_REMEDIATIONS = 10
const MIN_CORNER_ANGLE_DEG = 50 // ángulo mínimo en cualquier vértice de la casa

interface EdgeInfo {
  a: Point2D
  b: Point2D
  u: Point2D
  len: number
  inward: Point2D
}

interface Segment {
  a: Point2D
  b: Point2D
}

export class NeighborGrowth {
  generate(polygon: Polygon, options: HousingBlockOptions): House[] {
    const rng = new SeededRandom(options.seed)
    const ring = cleanRing(polygon)
    if (ring.length < 3) return []

    const edges = ring.map((_, i) => buildEdge(ring, i))
    const ringSegs = ringToSegments(ring)
    const gap = options.gap ?? 0

    const cursor = edges.map(() => 0) // frente ya ocupado por cada arista
    const done = edges.map(() => false)

    const houses: House[] = []
    let id = 0
    let placed = 0
    const builtSegs: Segment[] = []
    const builtPolys: Point2D[][] = []

    const target = Math.max(1, options.count)
    while (placed < target) {
      let progressed = false

      for (let e = 0; e < edges.length; e++) {
        if (done[e]) continue
        const edge = edges[e]
        let free = edge.len - cursor[e]

        if (free < MIN_FRONT) {
          done[e] = true
          continue
        }

        // Retiro lateral pedido por el barrio (gap > 0): una franja antes de la casa.
        if (gap > 0) {
          const setBack = Math.min(gap * 0.5, free * 0.3)
          cursor[e] += setBack
          free = edge.len - cursor[e]
          if (free < MIN_FRONT) {
            done[e] = true
            continue
          }
        }

        // Ancho deseado: presupuesto del hogar (ruido local).
        const w = clamp(rng.vary(BASE_FRONT, FRONT_VARIANCE), MIN_FRONT, free)
        if (w < MIN_FRONT) {
          done[e] = true
          continue
        }

        const t0 = cursor[e]
        const t1 = t0 + w
        const frontA = add(edge.a, scale(edge.u, t0))
        const frontB = add(edge.a, scale(edge.u, t1))
        const frontMid = add(edge.a, scale(edge.u, (t0 + t1) / 2))

        const cornerish = nearCorner(frontA, ring) || nearCorner(frontB, ring)

        // Profundidad deseada por esta familia y, en cada esquina de la fachada, un
        // rayo local: la casa se detiene en la primera pared/lindero que encuentra,
        // así nunca sobresale por fuera de la manzana en las esquinas.
        let desired = desiredDepth(firstHitT(frontMid, edge.inward, ringSegs, builtSegs), rng)
        if (cornerish) desired *= CORNER_DEPTH_RATIO
        // "Caja de zapatos": el fondo nunca se estira mucho más que el frente, así
        // el bloque no se llena de "chorizos" largos y angostos.
        desired = Math.min(desired, w * MAX_DEPTH_RATIO)
        desired = clamp(desired, MIN_DEPTH, MAX_DEPTH)
        let depthA = sideDepth(frontA, edge.inward, ringSegs, builtSegs, desired)
        let depthB = sideDepth(frontB, edge.inward, ringSegs, builtSegs, desired)

        if (depthA < MIN_DEPTH - 1e-9 || depthB < MIN_DEPTH - 1e-9) {
          // "No construyo": el frente se queda sin profundidad útil.
          cursor[e] = t1
          progressed = true
          continue
        }

        // Salvaguarda local contra solapes: si la casa toca a un vecino ya
        // construido (sobre todo en las esquinas), se encoje en profundidad hasta
        // dejar de tocarlo; si no es posible, "no construye".
        let poly = makePoly(frontA, frontB, edge.inward, depthA, depthB)
        let remediations = 0
        while (remediations < MAX_REMEDIATIONS && overlapsAny(poly, builtPolys)) {
          depthA *= OVERLAP_SHRINK
          depthB *= OVERLAP_SHRINK
          if (depthA < MIN_DEPTH - 1e-9 || depthB < MIN_DEPTH - 1e-9) {
            depthA = MIN_DEPTH
            depthB = MIN_DEPTH
            poly = makePoly(frontA, frontB, edge.inward, depthA, depthB)
            break
          }
          poly = makePoly(frontA, frontB, edge.inward, depthA, depthB)
          remediations++
        }

        if (overlapsAny(poly, builtPolys)) {
          cursor[e] = t1
          progressed = true
          continue
        }

        // Puntas agudas: si un vértice de la casa quedó con un ángulo muy estrecho
        // (como ocurre junto a las esquinas de la manzana), se le recorta la punta
        // con un bisel para que no quede una esquina de cuchilla.
        poly = bluntSharpCorners(poly)

        if (area(poly) < MIN_FRONT * MIN_DEPTH * 0.5) {
          cursor[e] = t1
          progressed = true
          continue
        }

        houses.push({ id: id++, polygon: poly, width: w, depth: (depthA + depthB) / 2, area: area(poly) })
        pushSegments(builtSegs, poly)
        builtPolys.push(poly)
        cursor[e] = t1
        placed++
        progressed = true
        if (placed >= target) break
      }

      if (!progressed) break
    }

    return houses
  }
}

function makePoly(frontA: Point2D, frontB: Point2D, inward: Point2D, depthA: number, depthB: number): Polygon {
  const backA = scale(inward, depthA)
  const backB = scale(inward, depthB)
  return [frontA, frontB, add(frontB, backB), add(frontA, backA)]
}

// La casa "toca" física y no geométrica: SAT (teorema de ejes separadores) entre
// dos cuadriláteros convexos. Si un eje separa las proyecciones, no hay solape.
function overlapsAny(poly: Point2D[], existing: Point2D[][]): boolean {
  for (const other of existing) {
    if (polygonsOverlap(poly, other)) return true
  }
  return false
}

// ¿Hay un vértice del anillo dentro del radio de tolerancia del punto? Sirve para
// detectar fachadas que terminan justo en una esquina de la manzana.
function nearCorner(p: Point2D, ring: Point2D[]): boolean {
  for (const v of ring) if (dist(p, v) < 0.01) return true
  return false
}

// Puntas agudas: "pelar" el filo. Cada vértice con ángulo interior menor a
// MIN_CORNER_ANGLE se elimina (colapsa con sus vecinos), una pasada a la vez;
// así una cuchilla de filo extremo se corta de a poco hasta dejar un canto romo.
// A diferencia del chamfer (que en filos muy agudos fabrica zigzag), pelar el
// vértice más puntudo es simple y no crea vértices nuevos.
function bluntSharpCorners(poly: Polygon): Polygon {
  for (let pass = 0; pass < 6 && poly.length > 3; pass++) {
    let spikeIdx = -1
    let spikeRad = Infinity
    const n = poly.length
    for (let i = 0; i < n; i++) {
      const cur = poly[i]
      const prev = poly[(i - 1 + n) % n]
      const next = poly[(i + 1) % n]
      const u = sub(cur, prev)
      const v = sub(next, cur)
      const angle = Math.atan2(Math.abs(cross(u, v)), dot(u, v))
      if ((angle * 180) / Math.PI < MIN_CORNER_ANGLE_DEG && angle < spikeRad) {
        spikeIdx = i
        spikeRad = angle
      }
    }
    if (spikeIdx === -1) return poly
    poly = compactPolygon(poly.filter((_, i) => i !== spikeIdx))
  }
  return poly
}

// Tras recortar una punta pueden quedar vértices casi colineales (dobleces
// muertos): los borra para no degradar el contorno.
function compactPolygon(poly: Polygon): Polygon {
  if (poly.length < 3) return poly
  const out: Point2D[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[(i - 1 + poly.length) % poly.length]
    const b = poly[i]
    const c = poly[(i + 1) % poly.length]
    const scaleFactor = Math.max(1e-9, length(sub(b, a)) * length(sub(c, a)))
    if (Math.abs(cross(sub(b, a), sub(c, a))) < 1e-4 * scaleFactor) continue
    out.push(b)
  }
  return out.length >= 3 ? out : poly
}

function polygonsOverlap(a: Point2D[], b: Point2D[]): boolean {
  for (const axis of polygonAxes(a).concat(polygonAxes(b))) {
    const pa = projectRange(a, axis)
    const pb = projectRange(b, axis)
    if (pa[1] <= pb[0] + 1e-6 || pb[1] <= pa[0] + 1e-6) return false
  }
  return true
}

function polygonAxes(p: Point2D[]): Point2D[] {
  const axes: Point2D[] = []
  for (let i = 0; i < p.length; i++) {
    const e = sub(p[(i + 1) % p.length], p[i])
    axes.push({ x: -e.y, y: e.x })
  }
  return axes
}

function projectRange(p: Point2D[], axis: Point2D): [number, number] {
  const len = length(axis) || 1
  const nx = axis.x / len
  const ny = axis.y / len
  let min = Infinity
  let max = -Infinity
  for (const v of p) {
    const t = v.x * nx + v.y * ny
    if (t < min) min = t
    if (t > max) max = t
  }
  return [min, max]
}

// Profundidad que la familia desea: una fracción (con ruido) de lo que midió.
function desiredDepth(measured: number, rng: SeededRandom): number {
  const base = measured < Infinity ? measured * BACK_RATIO : MAX_DEPTH
  return clamp(base * rng.vary(1, BACK_VARIANCE), MIN_DEPTH, MAX_DEPTH)
}

// Profundidad en un punto de la fachada: si la casa llega antes a una pared real
// (vecino o lindero), se detiene allí dejando una franja de seguridad de medio metro.
function sideDepth(front: Point2D, inward: Point2D, ring: Segment[], built: Segment[], desired: number): number {
  const hit = firstHitT(front, inward, ring, built)
  if (hit < desired) return Math.max(MIN_DEPTH, hit - 0.5)
  return desired
}

function buildEdge(ring: Polygon, index: number): EdgeInfo {
  const a = ring[index]
  const b = ring[(index + 1) % ring.length]
  const u = normalize(sub(b, a))
  let inward = { x: -u.y, y: u.x }
  const mid = midpoint(a, b)
  if (!pointInRing(add(mid, scale(inward, 1e-3)), ring)) inward = { x: u.y, y: -u.x }
  return { a, b, u, len: length(sub(b, a)), inward }
}

function ringToSegments(ring: Point2D[]): Segment[] {
  const segs: Segment[] = []
  for (let i = 0; i < ring.length; i++) segs.push({ a: ring[i], b: ring[(i + 1) % ring.length] })
  return segs
}

function pushSegments(out: Segment[], poly: Point2D[]): void {
  for (let i = 0; i < poly.length; i++) out.push({ a: poly[i], b: poly[(i + 1) % poly.length] })
}

// Primera distancia > 0 contra paredes reales (vecinos ya construidos) o los
// linderos de la manzana, en la dirección de la casa. Local: solo lo suyo.
function firstHitT(origin: Point2D, dir: Point2D, ring: Segment[], built: Segment[]): number {
  let best = Infinity
  for (const s of ring) {
    const hit = raySegmentHit(origin, dir, s.a, s.b)
    if (hit && hit.t > 1e-3 && hit.t < best) best = hit.t
  }
  for (const s of built) {
    const hit = raySegmentHit(origin, dir, s.a, s.b)
    if (hit && hit.t > 1e-3 && hit.t < best) best = hit.t
  }
  return best
}

// Limpieza del anillo: cierre redundante, puntos duplicados y vértices colineales.
function cleanRing(poly: Polygon): Point2D[] {
  let pts = [...poly]
  while (pts.length > 1 && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts.pop()
  if (pts.length < 3) return pts

  const dedup: Point2D[] = []
  for (const p of pts) {
    const prev = dedup[dedup.length - 1]
    if (!prev || dist(prev, p) > 1e-6) dedup.push(p)
  }

  let changed = true
  while (changed) {
    changed = false
    const n = dedup.length
    for (let i = 0; i < n; i++) {
      const a = dedup[(i - 1 + n) % n]
      const b = dedup[i]
      const c = dedup[(i + 1) % n]
      if (Math.abs(cross(sub(b, a), sub(c, a))) < 1e-9) {
        dedup.splice(i, 1)
        changed = true
        break
      }
    }
  }
  return dedup
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}