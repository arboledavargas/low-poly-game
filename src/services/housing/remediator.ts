// services/housing/remediator.ts
// Estrategias de remediación: correcciones LOCALES aplicadas a una casa candidata
// hasta dejarla limpia — o se descarta ("no construye"). Ninguna de estas
// funciones toca a los vecinos ni reparte nada: cada una arregla a UN hogar.

import { add, interiorAngleDeg, minInteriorAngleDeg, normalize, scale, sub, length } from './geometry.ts'
import { createPolygon, shoeBoxPolygon, type HouseBlueprint } from './builder.ts'
import { conflictsWith, hasSharpCorners } from './validator.ts'
import type { ConstraintSet } from './rules.ts'
import type { Point2D, Polygon } from './types.ts'

interface Cleared {
  blueprint: HouseBlueprint
  polygon: Polygon
}

// -------- Encogido por solape --------

// Si la casa toca a un vecino ya construido (sobre todo en las esquinas), se
// encoge en profundidad hasta dejar de tocarlo. Si al minimo sigue chocando,
// "no construye" (null).
export function shrinkUntilClear(bp: HouseBlueprint, existing: Polygon[], c: ConstraintSet): Cleared | null {
  let depthA = bp.depthA
  let depthB = bp.depthB

  for (let attempt = 0; attempt < c.maxRemediations; attempt++) {
    const blueprint = { ...bp, depthA, depthB }
    if (!conflictsWith(createPolygon(blueprint), existing)) {
      return { blueprint, polygon: createPolygon(blueprint) }
    }
    depthA *= c.overlapShrink
    depthB *= c.overlapShrink
  }

  const minBlueprint = { ...bp, depthA: c.minDepth, depthB: c.minDepth }
  if (!conflictsWith(createPolygon(minBlueprint), existing)) {
    return { blueprint: minBlueprint, polygon: createPolygon(minBlueprint) }
  }
  return null
}

// -------- Puntas agudas (sin triángulos) --------

// Pipeline de puntas, en dos pasos que JAMÁS dejan un triángulo:
//  1. "Pelo de espina": mientras sobren vértices (más de 5) y exista un ángulo
//     extremo (< trimDeg), se elimina el vértice más agudo. Solo se quita cuando
//     la casa tiene vértices de sobra — el mínimo nunca baja de 5.
//  2. "Bisel": el resto de ángulos agudos se convierten en chaflán — se
//     reemplazan por DOS vértices; el polígono solo puede crecer, jamás
//     reducirse a un triángulo.
export function fixSharpCorners(poly: Polygon, c: ConstraintSet): Polygon {
  let current = [...poly]

  // 1) Pelo de aguja (nunca bajar de 5 vértices)
  while (current.length > 5) {
    const spike = sharpestBelowThreshold(current, 18)
    if (!spike) break
    current = current.filter((_, k) => k !== spike.index)
  }

  // 2) Bisel del resto (nunca elimina vértices)
  for (let pass = 0; pass < 5 && current.length > 3; pass++) {
    const spike = sharpestBelowThreshold(current, c.minCornerAngleDeg)
    if (!spike) return current
    current = bevelVertex(current, spike.index, c.minCornerAngleDeg)
    if (minInteriorAngleDeg(current) >= c.minCornerAngleDeg) break
  }
  return current
}

interface SharpVertex {
  index: number
  angle: number
}

// Vértice con el ángulo interior más pequeño por debajo del umbral dado.
function sharpestBelowThreshold(poly: Polygon, thresholdDeg: number): SharpVertex | null {
  let best: SharpVertex | null = null
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const angle = interiorAngleDeg(poly, i)
    if (angle < thresholdDeg) {
      if (!best || angle < best.angle) best = { index: i, angle }
    }
  }
  return best
}

// Reemplaza el vértice `i` por un chaflán de dos puntos. Busca por prueba el
// corte mínimo que deja las dos esquinas nuevas por encima del ángulo mínimo.
function bevelVertex(poly: Polygon, i: number, minAngleDeg: number): Polygon {
  const n = poly.length
  const prev = poly[(i - 1 + n) % n]
  const next = poly[(i + 1) % n]
  const cur = poly[i]
  const ePrev = length(sub(cur, prev))
  const eNext = length(sub(next, cur))
  if (ePrev < 1e-9 || eNext < 1e-9) return poly

  const maxCut = Math.max(0.05, 0.49 * Math.min(ePrev, eNext))
  let bestCut = maxCut
  let bestAngles = -Infinity
  for (let c = 0.05; c <= maxCut + 1e-9; c += maxCut / 12) {
    const p1 = add(cur, scale(normalize(sub(prev, cur)), c))
    const p2 = add(cur, scale(normalize(sub(next, cur)), c))
    const candidate = cyclicReplace(poly, i, [p1, p2])
    const a1 = interiorAngleDeg(candidate, i)
    const a2 = interiorAngleDeg(candidate, (i + 1) % candidate.length)
    const weakest = Math.min(a1, a2)
    if (weakest >= minAngleDeg) return candidate
    if (weakest > bestAngles) {
      bestAngles = weakest
      bestCut = c
    }
  }
  const p1 = add(cur, scale(normalize(sub(prev, cur)), bestCut))
  const p2 = add(cur, scale(normalize(sub(next, cur)), bestCut))
  return cyclicReplace(poly, i, [p1, p2])
}

// Polígono con los vértices en índice `i` reemplazados por `replacements`, en
// orden (sin remover nada: solo agregar).
function cyclicReplace(poly: Polygon, i: number, replacements: Point2D[]): Polygon {
  const n = poly.length
  const out: Point2D[] = []
  for (let k = 0; k < n; k++) {
    if (k === i) out.push(...replacements)
    else out.push(poly[k])
  }
  return out
}

// -------- Orquestación de remediación --------

// Pipeline completo para una casa candidata:
//  1. "Pinza": si el trapecio juntó sus lados→ caja de zapatos (cara trasera
//     paralela), atacando las puntas en su origen.
//  2. "Encogido": si toca a un vecino, se encoje hasta dejar de tocarlo.
//  3. "Puntas": pelo + bisel (nunca triángulo).
//  4. "Seguridad": si algo quedó agudo o con demasiados vértices, se rehace
//     como caja de zapatos (cuadrilátero limpio garantizado). Y si no hay forma,
//     no se construye (null).
export function remediate(bp: HouseBlueprint, existing: Polygon[], c: ConstraintSet): Polygon | null {
  const initial = createPolygon(bp)
  if (minInteriorAngleDeg(initial) < c.pinchDeg) {
    const box = shoeBoxPolygon(bp, c.minDepth)
    if (!conflictsWith(box, existing)) return box
    return null
  }

  const cleared = shrinkUntilClear(bp, existing, c)
  if (!cleared) return null

  let final = fixSharpCorners(cleared.polygon, c)

  if (hasSharpCorners(final, c) || final.length > 6) {
    const safe = shoeBoxPolygon(cleared.blueprint, c.minDepth)
    if (!conflictsWith(safe, existing)) final = safe
    else return null
  }

  return final
}