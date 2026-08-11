// services/geometry/obb.ts
// Caja orientada (OBB) de un polígono: el marco local de una casa (HouseFrame). El
// polígono (lote de OSM) viene rotado respecto a los ejes del mundo; este módulo
// encuentra la orientación que minimiza el área del bbox probando las direcciones de
// cada borde, y devuelve un frame con u = eje largo. Es determinista: mismo polígono
// → mismo frame. CERO deps (solo los tipos de geometry).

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
