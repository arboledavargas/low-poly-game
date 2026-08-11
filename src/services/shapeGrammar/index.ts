// services/shapeGrammar/index.ts
// API pública del núcleo de gramáticas de forma. CERO dependencias externas.
// El consumidor NO ve el motor interno; solo estos símbolos.
//
// Quickstart:
//   import { derive, split, repeat, choose, scopeFromSize } from './index.ts'
//   const tree = derive({ root, rules, seed, maxDepth })
//   // `root` es un Shape con scope; crealo con scopeFromSize(w, h) o con el adapter
//   // que deriva el frame desde un polígono real (vive en el layer del juego).

export { derive, DEFAULT_MAX_DEPTH } from './engine.ts'
export type { Ctx, Rule, Rules, DeriveOptions } from './engine.ts'
export { split, repeat, choose, when, terminal, extrude } from './combinators.ts'
export type { SplitPiece, RepeatOptions, ChooseOption, ExtrudeOptions } from './combinators.ts'
export { scopeFromSize, scopeWithHeight, subScope, rectToWorld, identityFrame } from './scope.ts'
export type { Axis, Vec2, Rect, Frame, Scope, Shape } from './types.ts'
export { createRng } from './rng.ts'
export type { Rng } from './rng.ts'