// services/shapeGrammar/engine.ts
// Motor de derivación puro. Toma una gramática (mapa símbolo → regla) y un SCOPE
// raíz, y produce el ÁRBOL de `Shape` — sin construir ninguna geometría todavía.
// Es un recorrido determinista: mismo seed + misma gramática = mismo árbol.
//
// Regla: (shape, ctx) => Shape[]. Si una regla no aplica (when falso, split sin
// término aplicable, etc.) devuelve [] y el shape queda como hoja (no se parte más).
// El motor DETIENE la recursión automáticamente cuando:
//   - la regla del símbolo no existe o devuelve [],
//   - se supera maxDepth (anti-bucle infinito / split degenerado),
//   - un split no consume nada (from === to) — los combinadores devuelven [] ahí,
//     pero el motor además corta la profundidad como red de seguridad.

import { createRng, type Rng } from './rng.ts'
import type { Rect, Shape } from './types.ts'

export interface Ctx {
  depth: number
  maxDepth: number
  rng: Rng
  seed: number
}

export type Rule<A = unknown> = (shape: Shape<A>, ctx: Ctx) => Shape<A>[]

export type Rules<A = unknown> = Record<string, Rule<A>>

export const DEFAULT_MAX_DEPTH = 14

export interface DeriveOptions<A> {
  root: Shape<A>
  rules: Rules<A>
  seed: number
  maxDepth?: number
}

export function derive<A>({ root, rules, seed, maxDepth = DEFAULT_MAX_DEPTH }: DeriveOptions<A>): Shape<A> {
  const rng = createRng(seed)

  const expand = (shape: Shape<A>, ctx: Ctx): Shape<A> => {
    // 1) Profundidad tope: dejar de partir (anti bucles de reglas degeneradas).
    if (ctx.depth >= ctx.maxDepth) return shape

    // 2) Sin regla para este símbolo → hoja.
    const rule = rules[shape.symbol]
    if (!rule) return shape

    // 3) Aplicar: produce hijos o [] (no aplica → hoja).
    const children = rule(shape, ctx)
    if (children.length === 0) return shape

    // 4) Razonar sobre la recursión: el hijo no debe haber consumido la misma caja
    //    por el MISMO símbolo (regla identidad → loop). Ej: split que no corta nada.
    const noProgress = children.some(
      (c) => c.symbol === shape.symbol && sameRect(c.scope.rect, shape.scope.rect),
    )
    if (noProgress) return shape

    return {
      ...shape,
      children: children.map((child, i) =>
        expand(
          { ...child, scope: child.scope, attrs: child.attrs },
          { depth: ctx.depth + 1, maxDepth: ctx.maxDepth, seed, rng: ctx.rng.fork(i + 1) },
        ),
      ),
    }
  }

  // ids topológicos: "s{path.join('.')}" — el path es el breadcrumb, ya lo guardamos.
  const idPath = (path: number[]) => `s${path.length ? path.join('.') : '0'}`

  const assignIds = (shape: Shape<A>, path: number[]): Shape<A> => ({
    ...shape,
    id: idPath(path),
    path,
    children: shape.children.map((c, i) => assignIds(c, [...path, i])),
  })

  const expanded = expand(root, { depth: 0, maxDepth, seed, rng })
  return assignIds(expanded, [])
}

// ¿Dos rects ocupan exactamente el mismo bbox local? (para detectar regla-identidad)
function sameRect(a: Rect, b: Rect): boolean {
  return (
    a.u === b.u && a.v === b.v && a.w === b.w &&
    a.ox === b.ox && a.oy === b.oy && a.oz === b.oz
  )
}