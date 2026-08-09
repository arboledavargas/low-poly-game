// services/housing/geometry.ts
// Matemática 2D plana usada por el pipeline (sin jsts): área, pertenencia de
// puntos, intersecciones segmento/rayo. Los vectores son {x, y}.

import type { Point2D, Polygon } from './types.ts'

const EPSILON = 1e-9

export function add(a: Point2D, b: Point2D): Point2D {
  return { x: a.x + b.x, y: a.y + b.y }
}

export function sub(a: Point2D, b: Point2D): Point2D {
  return { x: a.x - b.x, y: a.y - b.y }
}

export function scale(a: Point2D, f: number): Point2D {
  return { x: a.x * f, y: a.y * f }
}

export function dot(a: Point2D, b: Point2D): number {
  return a.x * b.x + a.y * b.y
}

// Producto cruzado 2D (escalar resultante).
export function cross(a: Point2D, b: Point2D): number {
  return a.x * b.y - a.y * b.x
}

// Perpendicular izquierda (giro de 90° antihorario) de un vector.
export function leftPerp(a: Point2D): Point2D {
  return { x: -a.y, y: a.x }
}

export function length(a: Point2D): number {
  return Math.hypot(a.x, a.y)
}

export function normalize(a: Point2D): Point2D {
  const len = length(a)
  if (len < EPSILON) return { x: 0, y: 0 }
  return { x: a.x / len, y: a.y / len }
}

export function midpoint(a: Point2D, b: Point2D): Point2D {
  return scale(add(a, b), 0.5)
}

// Área firmada del polígono (shoelace). Positivo = anillo antihorario.
export function signedArea(poly: Polygon): number {
  let total = 0
  for (let i = 0; i < poly.length - 1; i++) {
    total += cross(poly[i], poly[i + 1])
  }
  return total / 2
}

export function area(poly: Polygon): number {
  return Math.abs(signedArea(poly))
}

// Centro de masa del polígono (promedio de los vértices del anillo cerrado).
export function centroid(poly: Polygon): Point2D {
  const pts = closeRing(poly)
  let x = 0
  let y = 0
  for (let i = 0; i < pts.length; i++) {
    x += pts[i].x
    y += pts[i].y
  }
  return { x: x / pts.length, y: y / pts.length }
}

// Rota un punto alrededor de un centro por `angle` radianes (antihorario).
export function rotate(p: Point2D, center: Point2D, angle: number): Point2D {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dx = p.x - center.x
  const dy = p.y - center.y
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  }
}

// Devuelve el polígono "cerrado": agrega el primer punto al final si falta.
export function closeRing(poly: Polygon): Polygon {
  if (poly.length < 3) return poly
  const first = poly[0]
  const last = poly[poly.length - 1]
  if (first.x !== last.x || first.y !== last.y) {
    return [...poly, first]
  }
  return poly
}

// Ray casting: ¿está el punto dentro del anillo (no importa el sentido del giro)?
export function pointInRing(p: Point2D, ring: Polygon): boolean {
  const pts = closeRing(ring)
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
    const a = pts[i]
    const b = pts[j]
    const intersects =
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    if (intersects) inside = !inside
  }
  return inside
}

// ¿Está dentro del polígono "con hoyos"? (residual de la parcela).
export function pointInFace(p: Point2D, shell: Polygon, holes: Polygon[]): boolean {
  if (!pointInRing(p, shell)) return false
  for (const hole of holes) {
    if (pointInRing(p, hole)) return false
  }
  return true
}

// -------- Ángulos y superposición (puras) --------

// Ángulo interior (grados) en el vértice `i` de un polígono convexo.
export function interiorAngleDeg(p: Polygon, i: number): number {
  const n = p.length
  if (n < 3) return 0
  const cur = p[i]
  const prev = p[(i - 1 + n) % n]
  const next = p[(i + 1) % n]
  const u = sub(cur, prev)
  const v = sub(next, cur)
  return (Math.atan2(Math.abs(cross(u, v)), dot(u, v)) * 180) / Math.PI
}

// Ángulo interior mínimo del polígono (grados). 0 si el polígono es inválido.
export function minInteriorAngleDeg(p: Polygon): number {
  let min = Infinity
  for (let i = 0; i < p.length; i++) min = Math.min(min, interiorAngleDeg(p, i))
  return Number.isFinite(min) ? min : 0
}

// Ejes del SAT (normales de las aristas) de un polígono.
export function polygonAxes(p: Polygon): Point2D[] {
  const axes: Point2D[] = []
  for (let i = 0; i < p.length; i++) {
    const e = sub(p[(i + 1) % p.length], p[i])
    axes.push({ x: -e.y, y: e.x })
  }
  return axes
}

function projectRange(p: Polygon, axis: Point2D): [number, number] {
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

// Grosor de penetración entre dos convexos (SAT): el solape mínimo sobre TODAS
// las proyecciones. Devuelve 0 si están separados o solo se tocan (pared común).
export function penetrationDepth(a: Polygon, b: Polygon): number {
  let minOverlap = Infinity
  for (const axis of polygonAxes(a).concat(polygonAxes(b))) {
    const pa = projectRange(a, axis)
    const pb = projectRange(b, axis)
    const overlap = Math.min(pa[1], pb[1]) - Math.max(pa[0], pb[0])
    if (overlap <= 0) return 0
    if (overlap < minOverlap) minOverlap = overlap
  }
  return minOverlap
}

// ¿Se superponen dos convexos más allá de `tolerance` metros? `tolerance` ~1e-6
// permite que las casas medianeras se toquen sin considerarse en conflicto.
export function hasOverlap(a: Polygon, b: Polygon, tolerance = 1e-6): boolean {
  return penetrationDepth(a, b) > tolerance
}

export interface RayHit {
  t: number
  u: number
}

// Intersección rayo (origen, dir) vs segmento a→b. Devuelve t (parámetro sobre
// el rayo, >= 0) y u (parámetro sobre el segmento, 0..1). null si no corta.
export function raySegmentHit(origin: Point2D, dir: Point2D, a: Point2D, b: Point2D): RayHit | null {
  const ab = sub(b, a)
  const denom = cross(dir, ab)
  if (Math.abs(denom) < EPSILON) return null
  const oa = sub(a, origin)
  const t = cross(oa, ab) / denom
  const u = cross(oa, dir) / denom
  if (t < 0 || u < 0 || u > 1) return null
  return { t, u }
}

export interface BoundaryHit {
  t: number
  u: number
  edgeKey: string
}

// Como el raycast clásico pero IDENTIFICA el borde golpeado (para emparejar el lote
// opuesto) y con FILTRO DIRECCIONAL: un rayo debe buscar la cara OPUESTA de la
// manzana, no las paredes laterales. Los bordes casi PARALELOS al rayo (las calles
// vecinas, que "engañan" a un lote de esquina y lo aplastan) se descartan:
//   aligned = |rayo x bordeDir|  (0 = paralelo, 1 = perpendicular)
// Solo se consideran bordes razonablemente perpendiculares al rayo (aligned>=tol).
// `tol` por defecto 0.5 ≈ bordes con ángulo al rayo de al menos 30°.
export function nearestBoundaryHit(
  origin: Point2D,
  dir: Point2D,
  edges: Array<{ a: Point2D; b: Point2D; key: string }>,
  skipKey: string,
  maxDistance: number,
  tol = 0.5,
): RayHit & { edgeKey: string } | null {
  const n = normalize(dir)
  let best: (RayHit & { edgeKey: string }) | null = null
  for (const edge of edges) {
    if (edge.key === skipKey) continue
    const aligned = Math.abs(cross(n, normalize(sub(edge.b, edge.a))))
    if (aligned < tol) continue // pared lateral casi paralela al rayo → ignorar
    const hit = raySegmentHit(origin, n, edge.a, edge.b)
    if (hit === null) continue
    if (best === null || hit.t < best.t) best = { ...hit, edgeKey: edge.key }
  }
  if (best === null) return null
  return { ...best, t: Math.min(best.t, maxDistance) }
}

// Primer corte del rayo hacia el interior construible: el borde más cercano
// (excluyendo `skip`). Devuelve la distancia o Infinity si no encuentra borde.
export function nearestBoundary(
  origin: Point2D,
  dir: Point2D,
  edges: Array<{ a: Point2D; b: Point2D; key: string }>,
  skipKey: string,
  maxDistance: number,
): number {
  const hit = nearestBoundaryHit(origin, dir, edges, skipKey, maxDistance)
  return hit === null ? maxDistance : hit.t
}

// Recorte de un polígono al semi-plano delimitado por la línea que pasa por `vertex`
// con dirección `dir`: si `keepPositive` conserva los puntos con cross(dir, p-vertex) >= 0,
// y los puntos del semi-plano opuesto se recortan (Sutherland–Hodgman).
// Devuelve null si el polígono desaparece (lote de esquina degenerado).
export function clipPolygonToHalfPlane(polygon: Point2D[], vertex: Point2D, dir: Point2D, keepPositive: boolean): Polygon | null {
  const input = closeRing(polygon)
  const out: Point2D[] = []

  const side = (p: Point2D): number => cross(dir, sub(p, vertex))

  for (let i = 0; i < input.length - 1; i++) {
    const a = input[i]
    const b = input[i + 1]
    const sA = side(a) >= 0
    const sB = side(b) >= 0
    if (sA === sB) {
      if (sA === keepPositive) out.push(b)
      continue
    }
    // La arista cruza el borde: intersectar.
    const boundary = intersection(a, b, vertex, add(dir, vertex))
    if (sA === keepPositive) out.push(boundary)
    if (sB === keepPositive) out.push(boundary)
    if (sB === keepPositive) out.push(b)
  }

  if (out.length < 3) return null
  return closeRing(out)
}

// Intersección de dos segmentos: a→b y c→d. Devuelve el punto o null.
function intersection(a: Point2D, b: Point2D, c: Point2D, d: Point2D): Point2D {
  const ab = sub(b, a)
  const cd = sub(d, c)
  const denom = cross(ab, cd)
  const t = cross(sub(c, a), cd) / denom
  return add(a, scale(ab, t))
}