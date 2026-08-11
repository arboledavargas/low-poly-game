// services/geometry/obb.ts
// Caja orientada (OBB) de un polígono: el marco local de una casa (HouseFrame). El
// polígono (lote de OSM) viene rotado respecto a los ejes del mundo. Dos variantes:
//
//   - orientedBoxFromPolygon: encuentra la orientación que minimiza el área del bbox
//     probando las direcciones de cada borde, con u = eje largo. Útil cuando NO hay
//     calles (frente arbitrario).
//   - streetFrameFromPolygon: coloca el frente (v=0, donde vive la fachada) en la
//     arista del lote que mira a la CALLE — la puerta queda en la pared correcta.
//
// Ambos son deterministas: mismo polígono → mismo frame. CERO deps (solo los tipos de
// geometry).

import type { HouseFrame, Point2D } from './types.ts'

interface Projection {
  uLen: number
  vLen: number
  minU: number
  minV: number
}

// Proyecta el polígono sobre los ejes (u = cos,sin ; v = −sin,cos).
function project(polygon: readonly Point2D[], cos: number, sin: number): Projection {
  let minU = Infinity
  let maxU = -Infinity
  let minV = Infinity
  let maxV = -Infinity
  for (const p of polygon) {
    const u = cos * p.x + sin * p.z
    const v = -sin * p.x + cos * p.z
    if (u < minU) minU = u
    if (u > maxU) maxU = u
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }
  return { uLen: maxU - minU, vLen: maxV - minV, minU, minV }
}

export function orientedBoxFromPolygon(polygon: readonly Point2D[]): HouseFrame {
  // Candidatos: la dirección de cada borde y su perpendicular (misma área → prueba
  // ambas). Skip de bordes degenerados (longitud ~0).
  const candidates: Array<{ cos: number; sin: number }> = []
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    if (len < 1e-9) continue
    const e = { cos: (b.x - a.x) / len, sin: (b.z - a.z) / len }
    candidates.push(e, { cos: -e.sin, sin: e.cos })
  }

  let bestCos = 1
  let bestSin = 0
  let bestArea = Infinity
  for (const c of candidates) {
    const proj = project(polygon, c.cos, c.sin)
    const area = proj.uLen * proj.vLen
    if (area < bestArea) {
      bestArea = area
      bestCos = c.cos
      bestSin = c.sin
    }
  }

  // u = eje largo: las dos orientaciones dan la misma área; desempatamos a favor del
  // eje más largo (consistente para el split de la fachada).
  let { uLen, vLen, minU, minV } = project(polygon, bestCos, bestSin)
  if (uLen < vLen) {
    const nc = -bestSin
    const ns = bestCos
    const p = project(polygon, nc, ns)
    uLen = p.uLen
    vLen = p.vLen
    minU = p.minU
    minV = p.minV
    bestCos = nc
    bestSin = ns
  }

  // Origen local (u=0, v=0) = el punto del mundo que proyecta a (minU, minV).
  const originX = bestCos * minU - bestSin * minV
  const originZ = bestSin * minU + bestCos * minV

  return {
    originX,
    originZ,
    cos: bestCos,
    sin: bestSin,
    uLen,
    vLen,
    theta: Math.atan2(bestSin, bestCos),
  }
}

// Punto del mundo → local (u, v). Los coords locales del polígono quedan en [0, uLen]×[0, vLen].
export function toLocalPoint(frame: HouseFrame, p: Point2D): Point2D {
  const dx = p.x - frame.originX
  const dz = p.z - frame.originZ
  return { x: frame.cos * dx + frame.sin * dz, z: -frame.sin * dx + frame.cos * dz }
}

// Punto local (u, v) → mundo. Inversa de toLocalPoint.
export function toWorldPoint(frame: HouseFrame, p: Point2D): Point2D {
  return {
    x: frame.originX + frame.cos * p.x - frame.sin * p.z,
    z: frame.originZ + frame.sin * p.x + frame.cos * p.z,
  }
}

// -------- frente orientado a la calle --------

// Distancia al cuadrado de un punto a un segmento (2D).
function pointToSegmentSq(
  px: number, pz: number,
  ax: number, az: number,
  bx: number, bz: number,
): number {
  const dx = bx - ax
  const dz = bz - az
  const lenSq = dx * dx + dz * dz
  if (lenSq < 1e-12) {
    const qx = px - ax
    const qz = pz - az
    return qx * qx + qz * qz
  }
  let t = ((px - ax) * dx + (pz - az) * dz) / lenSq
  t = Math.max(0, Math.min(1, t))
  const qx = ax + t * dx - px
  const qz = az + t * dz - pz
  return qx * qx + qz * qz
}

// Distancia del punto (px, pz) a la polilínea más cercana del set (ej. los ejes de las
// calles del blackboard). Infinito si no hay polilíneas.
export function nearestStreetDistance(
  px: number,
  pz: number,
  centerlines: readonly (readonly Point2D[])[],
): number {
  let bestSq = Infinity
  for (const line of centerlines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const d = pointToSegmentSq(px, pz, line[i].x, line[i].z, line[i + 1].x, line[i + 1].z)
      if (d < bestSq) bestSq = d
    }
  }
  return Math.sqrt(bestSq)
}

// Marco local de una casa orientado al FRENTE DE LA CALLE: encuentra la arista del
// footprint cuya distancia al eje de calle más próximo es mínima (el frente real, no
// una cara arbitraria del bbox) y la coloca en v=0 — la fachada. Así la puerta mira a
// la calle y cae en la pared correcta aunque el lote sea ancho-frontal O angosto y
// profundo (el eje u es la dirección de la arista frontal, no el eje largo).
//
//   u = dirección de la arista frontal (ancho de fachada)
//   v = perpendicular, hacia el INTERIOR del lote (el origen se elige para que todos
//       los vértices queden con v ≥ 0; el frente queda en v=0)
//
// Devuelve null si no hay calles (no hay cómo saber el frente) o el polígono es
// degenerado — el llamador cae al bbox de área mínima (orientedBoxFromPolygon).
export function streetFrameFromPolygon(
  polygon: readonly Point2D[],
  centerlines: readonly (readonly Point2D[])[],
): HouseFrame | null {
  if (centerlines.length === 0 || polygon.length < 3) return null

  // Arista frontal: mínima distancia (del punto medio) al eje de calle más próximo,
  // desempatando por la arista más larga (el frente real es la cara más amplia).
  let best = -1
  let bestD = Infinity
  let bestLen = -1
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    if (len < 0.3) continue
    const d = nearestStreetDistance((a.x + b.x) / 2, (a.z + b.z) / 2, centerlines)
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) <= 1e-9 && len > bestLen)) {
      best = i
      bestD = d
      bestLen = len
    }
  }
  if (best < 0) return null

  let start = polygon[best]
  const end = polygon[(best + 1) % polygon.length]

  let ux = end.x - start.x
  let uz = end.z - start.z
  const uLen = Math.hypot(ux, uz)
  ux /= uLen
  uz /= uLen

  // v = perpendicular (−uz, ux). Si el centroide del lote queda en v negativo, giramos
  // π (u = −u, v = −v, origen = extremo opuesto) para que el interior quede en v ≥ 0.
  let cx = 0
  let cz = 0
  for (const p of polygon) { cx += p.x; cz += p.z }
  cx /= polygon.length
  cz /= polygon.length
  let vx = -uz
  let vz = ux
  const vDot = vx * (cx - start.x) + vz * (cz - start.z)
  if (vDot < 0) {
    ux = -ux
    uz = -uz
    vx = -vx
    vz = -vz
    start = end
  }

  // Profundidad del lote: extensión en v de todo el polígono.
  let minV = Infinity
  let maxV = -Infinity
  for (const p of polygon) {
    const vv = vx * (p.x - start.x) + vz * (p.z - start.z)
    if (vv < minV) minV = vv
    if (vv > maxV) maxV = vv
  }

  return {
    originX: start.x,
    originZ: start.z,
    cos: ux,
    sin: uz,
    uLen,
    vLen: maxV - minV,
    theta: Math.atan2(uz, ux),
  }
}
