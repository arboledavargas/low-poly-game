// services/housing/rules.ts
// Reglas DECLARATIVAS de construcción: cómo un hogar DECIDE. Nada se reparte a
// nivel global; cada familia recibe presupuesto (frente libre), su medición
// local (profundidad que ve) y las reglas del barrio. Todo son funciones puras,
// componibles y deterministas — no mutan su entrada, devuelven valores nuevos.

import { SeededRandom } from './seededRandom.ts'

export interface ConstraintSet {
  minFront: number // frente mínima (m) para poder construir
  minDepth: number // profundidad mínima (m) para que valga la pena
  maxDepth: number // tope: la casa no se estira más allá de esto
  baseFront: number // frente típico de un hogar (promedio hacia la calle)
  frontVariance: number // frente real: base ± varianza con ruido vecinal
  maxDepthRatio: number // "caja de zapatos": fondo nunca mayor a N× el frente
  backRatio: number // el hogar ocupa esta fracción de la profundidad que mide
  backVariance: number // ruido sobre la fracción anterior
  cornerDepthRatio: number // la casa de esquina sale más corta, como en la realidad
  overlapShrink: number // si toca un vecino, la casa se encoge en profundidad
  maxRemediations: number // cuántos intentos de encogido se permiten
  minCornerAngleDeg: number // ángulo mínimo en cualquier vértice de la casa
  pinchDeg: number // si el trapecio pincha en el fondo con este ángulo o menos, se "caja de zapatos"
}

export const DEFAULT_CONSTRAINTS: ConstraintSet = {
  minFront: 6,
  minDepth: 4,
  maxDepth: 26,
  baseFront: 9,
  frontVariance: 0.3,
  maxDepthRatio: 2.2,
  backRatio: 0.85,
  backVariance: 0.12,
  cornerDepthRatio: 0.55,
  overlapShrink: 0.7,
  maxRemediations: 10,
  minCornerAngleDeg: 50,
  pinchDeg: 38,
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

// Ancho que pide la familia: presupuesto con ruido vecinal, ajustado al frente
// libre que quedó en la calle. Nunca supera lo disponible.
export function decideFrontWidth(available: number, rng: SeededRandom, c: ConstraintSet): number {
  const desired = rng.vary(c.baseFront, c.frontVariance)
  return clamp(desired, c.minFront, available)
}

// Profundidad que la familia desea: una fracción (con ruido) de lo que midió en
// su retaguardia, acotada por la esquina (si aplica), la "caja de zapatos"
// (ratio frente/fondo) y los límites duros.
export function decideDepth(
  measured: number,
  width: number,
  cornerish: boolean,
  rng: SeededRandom,
  c: ConstraintSet,
): number {
  const base = measured < Infinity ? measured * c.backRatio : c.maxDepth
  let desired = base * rng.vary(1, c.backVariance)
  if (cornerish) desired *= c.cornerDepthRatio
  desired = Math.min(desired, width * c.maxDepthRatio)
  return clamp(desired, c.minDepth, c.maxDepth)
}