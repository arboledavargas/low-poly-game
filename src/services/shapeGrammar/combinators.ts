// services/shapeGrammar/combinators.ts
// Los combinadores de la gramática: `split`, `repeat`, `choose`, `when`, `terminal`.
// Cada uno devuelve una `Rule` (función pura shape → Shape[]), y como los combinadores
// componen entre sí, las reglas se escriben declarativas SIN tocar geometría.
//
// Reglas de oro (protegen al motor contra loops):
//   - Todo `split` GARANTIZA progreso: clampa las posiciones al tamaño y devuelve hijos
//     estrictamente más chicos en el eje partido. Si no hay espacio, devuelve [].
//   - `repeat` con `size/step` siempre avanza: cuenta el número de copias que caben y
//     nunca divide en cero/uno por posición 0.
//   - `terminal` para una rama que no debe seguirse. Cuando una regla "no aplica",
//     los combinadores devuelven [] y el shape queda como hoja.

import type { Axis } from './types.ts'
import type { Ctx, Rule } from './engine.ts'
import type { Shape } from './types.ts'
import { scopeWithHeight, subScope } from './scope.ts'

// ----- utilidades internas -----

// Crea un shape hijo con scope PROPIO (la tajada) heredando id/attrs del padre.
function sliceChild<A>(shape: Shape<A>, axis: Axis, from: number, to: number, symbol: string, set?: Partial<A>): Shape<A> {
  const scope = subScope(shape.scope, axis, from, to)
  return { ...shape, symbol, scope, attrs: { ...shape.attrs, ...(set ?? {}) } }
}

// ----- split -----

export interface SplitPiece {
  // Símbolo con el que nacerá el hijo.
  symbol: string
  // Tamaño ABSOLUTO en el eje (metros) o RELATIVO a lo que queda (0..1).
  abs?: number
  rel?: number
  // Condición: solo existe si `when` es verdadero contra el shape PADRE.
  when?: (shape: Shape) => boolean
  // Attrs que se funden al hijo (ej. { floor: 1 }).
  set?: Record<string, unknown>
}

// Parte una caja por un eje en piezas (con restos: `0` o una pieza a la que no
// se le asigna símbolo). Cada pieza cumple from < to y to ≤ size (clamped).
export function split<A>(axis: Axis, pieces: SplitPiece[]): Rule<A> {
  return (shape: Shape<A>, ctx: Ctx) => {
    void ctx
    const total = shape.scope.size(axis)
    const children: Shape<A>[] = []
    let cursor = 0

    for (const piece of pieces) {
      if (piece.when && !piece.when(shape)) continue
      const size = piece.abs !== undefined ? piece.abs : piece.rel !== undefined ? piece.rel * (total - cursor) : 0
      const clamped = clampSize(size, total - cursor)
      if (clamped <= 0) continue
      children.push(sliceChild(shape, axis, cursor, cursor + clamped, piece.symbol, piece.set as Partial<A> | undefined))
      cursor += clamped
    }

    // Si sobra espacio y NO hay pieza que lo absorba, lo tiramos (elipse el resto) —
    // las guías de estilo CGA eligen callar los restos; nosotros también (menos
    // incómodo que lanzar error y no es error de gramática).
    return children
  }
}

function clampSize(size: number, max: number): number {
  return Math.max(0, Math.min(size, max))
}

// ----- repeat -----

export interface RepeatOptions {
  // Tamaño de CADA copia (en el eje).
  size: number
  // Espacio entre copias (por defecto 0).
  gap?: number
  // Cómo tratar el resto: 'trim' lo tira (default), 'push' escala/estira.
  overflow?: 'trim' | 'push'
}

// Repite una pieza N veces a lo largo de un eje. `symbol` es el del símbolo de cada
// copia (ej. 'Window'); cada copia puede traer `set` (attrs por copia).
export function repeat<A>(axis: Axis, opts: RepeatOptions, symbol: string, set?: Record<string, unknown>): Rule<A> {
  const gap = opts.gap ?? 0
  return (shape: Shape<A>, _ctx: Ctx) => {
    const total = shape.scope.size(axis)
    const step = opts.size + gap
    if (opts.size <= 0 || step <= 0 || total <= 0) return []
    let count = Math.floor(total / step)
    if (count <= 0) return []

    // overflow 'trim' (default): el resto se descarta (la última copia queda con su
    // tamaño nominal). 'push': la última copia crece para absorber el resto.
    let remainder = 0
    if (opts.overflow === 'push') {
      remainder = total - count * step
      if (count < 1 && remainder > 0) return []
    }

    const children: Shape<A>[] = []
    let cursor = 0
    for (let i = 0; i < count; i++) {
      const isLast = i === count - 1
      const size = isLast ? opts.size + remainder : opts.size
      children.push(sliceChild(shape, axis, cursor, cursor + size, symbol, set as Partial<A> | undefined))
      cursor += size + gap
    }
    return children
  }
}

// ----- choose -----

export interface ChooseOption<A> {
  weight: number
  rule: Rule<A>
}

// Elige una regla al azar con pesos.
export function choose<A>(options: ChooseOption<A>[]): Rule<A> {
  return (shape: Shape<A>, ctx: Ctx) => {
    const total = options.reduce((acc, o) => acc + o.weight, 0)
    if (total <= 0) return []
    let roll = ctx.rng.next() * total
    for (const option of options) {
      roll -= option.weight
      if (roll < 0) return option.rule(shape, ctx)
    }
    return options[options.length - 1].rule(shape, ctx)
  }
}

// ----- when -----

// Corredor condicional: si `cond(shape)` es verdadero, aplica `rule`; si no, no
// produce hijos (el shape queda como hoja). La condición evalúa contra el shape
// PADRE (sus attrs), como en el ejemplo de la puerta en planta baja.
export function when<A>(cond: (shape: Shape<A>) => boolean, rule: Rule<A>): Rule<A> {
  return (shape: Shape<A>, ctx: Ctx) => (cond(shape) ? rule(shape, ctx) : [])
}

// ----- extrude -----

export interface ExtrudeOptions {
  // Símbolo del hijo extruido (default: el mismo del padre).
  symbol?: string
  // Attrs que se funden al hijo (ej. { material: 'roof' }).
  set?: Record<string, unknown>
}

// Convierte un footprint 2D en volumen: eleva el scope a una altura `height` (m)
// vía scopeWithHeight (mismo plano u/v, w = height, oz conservado). Pensado para el
// arranque de gramáticas volumétricas: Building → extrude(9) y ya se puede
// split('w') en pisos. Devolver un solo hijo con w distinto garantiza progreso
// (sameRect compara w); si height ≤ 0 devuelve [] (el shape queda como hoja).
export function extrude<A>(height: number, opts?: ExtrudeOptions): Rule<A> {
  return (shape: Shape<A>, _ctx: Ctx) => {
    if (!(height > 0)) return []
    const symbol = opts?.symbol ?? shape.symbol
    return [{ ...shape, symbol, scope: scopeWithHeight(shape.scope, height), attrs: { ...shape.attrs, ...(opts?.set ?? {}) }, children: [] }]
  }
}

// ----- terminal -----

// Hoja explícita: no sigue partiéndose. Devuelve el shape SIN hijos (idéntico
// scope), por lo que el materializer ve "esto es una pieza final".
export function terminal<A>(shape: Shape<A>): Shape<A>[] {
  return [{ ...shape, children: [] }]
}