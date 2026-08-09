// services/housing/neighborGrowth.ts
// Orquestador del "vecindario": la ciudad crece casa a casa, como en la vida
// real. PRINCIPIO: ninguna decisión es global. Cada hogar se decide SOLO con lo
// que ve a su alrededor — la pared del vecino que ya construyó, su acceso a la
// calle y el tope que encuentra en su propia retaguardia. No hay reparto de
// lotes ni operaciones booleanas; incluso puede decidir "no construir" si el
// espacio no le alcanza.
//
// Este módulo solo ORQUESTA: las decisiones de tamaño viven en `rules.ts`, los
// polígonos en `builder.ts`, la validación en `validator.ts` y los arreglos en
// `remediator.ts`. El orden de construcción (oleadas sobre la frontera de la
// manzana) es local y determinista; mismo bloque + misma seed = mismo barrio.

import { add, area, cross, length, midpoint, normalize, pointInRing, raySegmentHit, scale, sub } from './geometry.ts'
import { SeededRandom } from './seededRandom.ts'
import { DEFAULT_CONSTRAINTS, decideDepth, decideFrontWidth, type ConstraintSet } from './rules.ts'
import { remediate } from './remediator.ts'
import type { HouseBlueprint } from './builder.ts'
import type { House, HousingBlockOptions, Point2D, Polygon } from './types.ts'

interface EdgeInfo {
  a: Point2D
  b: Point2D
  u: Point2D // dirección unitaria a lo largo de la arista
  len: number
  inward: Point2D
}

interface Segment {
  a: Point2D
  b: Point2D
}

export class NeighborGrowth {
  private c: ConstraintSet

  // Política del barrio: se puede inyectar una parcial y el resto usa defaults.
  constructor(policy?: Partial<ConstraintSet>) {
    this.c = { ...DEFAULT_CONSTRAINTS, ...policy }
  }

  generate(polygon: Polygon, options: HousingBlockOptions): House[] {
    const rng = new SeededRandom(options.seed)
    const ring = cleanRing(polygon)
    if (ring.length < 3) return []

    const edges = ring.map((_, i) => buildEdge(ring, i))
    const ringSegs = ringToSegments(ring)
    const gap = options.gap ?? 0
    const c = this.c

    const cursor = edges.map(() => 0) // frente ya ocupado por cada arista
    const done = edges.map(() => false)

    const houses: House[] = []
    const builtSegs: Segment[] = []
    const builtPolys: Polygon[] = []
    let id = 0
    let placed = 0

    const target = Math.max(1, options.count)
    while (placed < target) {
      let progressed = false

      for (let e = 0; e < edges.length; e++) {
        if (done[e]) continue
        const edge = edges[e]
        let free = edge.len - cursor[e]

        if (free < c.minFront) {
          done[e] = true
          continue
        }

        // Retiro lateral pedido por el barrio (gap > 0): una franja antes de la casa.
        if (gap > 0) {
          const setBack = Math.min(gap * 0.5, free * 0.3)
          cursor[e] += setBack
          free = edge.len - cursor[e]
          if (free < c.minFront) {
            done[e] = true
            continue
          }
        }

        // Ancho que pide la familia: presupuesto con ruido vecinal (regla local).
        const w = decideFrontWidth(free, rng, c)
        if (w < c.minFront) {
          done[e] = true
          continue
        }

        const t0 = cursor[e]
        const t1 = t0 + w
        const frontA = add(edge.a, scale(edge.u, t0))
        const frontB = add(edge.a, scale(edge.u, t1))
        const frontMid = add(edge.a, scale(edge.u, (t0 + t1) / 2))

        const cornerish = nearCorner(frontA, ring) || nearCorner(frontB, ring)

        // Profundidad que desea la familia (regla local) y, en cada esquina de la
        // fachada, un rayo: la casa se detiene en la primera pared/lindero que
        // encuentra, así nunca sobresale por fuera de la manzana en las esquinas.
        const measured = firstHitT(frontMid, edge.inward, ringSegs, builtSegs)
        const desired = decideDepth(measured, w, cornerish, rng, c)
        const depthA = sideDepth(frontA, edge.inward, ringSegs, builtSegs, desired, c.minDepth)
        const depthB = sideDepth(frontB, edge.inward, ringSegs, builtSegs, desired, c.minDepth)

        if (depthA < c.minDepth - 1e-9 || depthB < c.minDepth - 1e-9) {
          // "No construyo": el frente se queda sin profundidad útil.
          cursor[e] = t1
          progressed = true
          continue
        }

        // Remediar: pinza → encogido → puntas → seguridad. Devuelve el polígono
        // limpio o null ("no construye" si no hay forma de acomodarlo).
        const blueprint: HouseBlueprint = { frontA, frontB, inward: edge.inward, depthA, depthB }
        const poly = remediate(blueprint, builtPolys, c)
        if (poly === null) {
          cursor[e] = t1
          progressed = true
          continue
        }

        if (area(poly) < c.minFront * c.minDepth * 0.5) {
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

// Profundidad en un punto de la fachada: si la casa llega antes a una pared real
// (vecino o lindero), se detiene allí dejando una franja de seguridad de medio
// metro; si no, usa la profundidad que la familia desea.
function sideDepth(front: Point2D, inward: Point2D, ring: Segment[], built: Segment[], desired: number, minDepth: number): number {
  const hit = firstHitT(front, inward, ring, built)
  if (hit < desired) return Math.max(minDepth, hit - 0.5)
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
// linderos de la manzana, en la dirección de la casa. Local: solo toca lo propio.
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

// ¿Hay un vértice del anillo dentro del radio de tolerancia del punto? Sirve para
// detectar fachadas que terminan justo en una esquina de la manzana.
function nearCorner(p: Point2D, ring: Point2D[]): boolean {
  for (const v of ring) if (dist(p, v) < 0.01) return true
  return false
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