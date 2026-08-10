// services/shapeGrammar/types.ts
// Núcleo del motor de gramáticas de forma. CERO dependencias externas (ni three ni
// jsts): todo el álgebra vive sobre rects/frames y `Size`, que son números planos.
//
// Contrato mental:
//   - Un `Scope` es "dónde estoy parado y hacia dónde miro", traducido a un RECT junto
//     con un FRAME (origen + base ortonormal u/v). Las reglas razonan en números
//     simples (x = w/2 - doorW/2) SIN saber la posición/rotación real del mundo.
//   - La derivación produce un ÁRBOL de `Shape` (sin geometría todavía). La
//     materialización (a THREE, a SVG, a JSON) es responsabilidad del consumidor.
//   - El motor no sabe si detrás hay un polígono real: el adapter de entrada (que vive
//     en el juego) deriva el frame apretando la caja que envuelve al polígono. Aquí
//     solo hay cajas.

// Un eje local del scope. `u` = a lo largo (la dirección de "adelante"), `v` = lateral.
export type Axis = 'u' | 'v'

// Punto en 2D local (no es el X/Z del mundo; el mundo solo lo ve el materializer).
export interface Vec2 {
  x: number
  y: number
}

// Rectángulo local: tamaño (u, v) + desfase (ox, oy) respecto al origen del frame.
export interface Rect {
  u: number
  v: number
  ox: number
  oy: number
}

// Frame = origen + base ortonormal. Origen en coordenadas del PADRE; base en el
// plano del padre. Con esto un materializer compone transformaciones sin más.
export interface Frame {
  origin: Vec2
  basis: {
    u: Vec2
    v: Vec2
  }
}

export interface Scope {
  rect: Rect
  frame: Frame
  // Cuánto ocupa en el eje pedido (la regla razona con esto).
  size(axis: Axis): number
  // Porción [from, to) del rect a lo largo de `axis`, mismo frame. Precondición
  // del contrato: 0 ≤ from < to ≤ size(axis). Los combinadores garantizan eso.
  slice(axis: Axis, from: number, to: number): Scope
}

// Nodo del árbol de derivación. `attrs` son los datos que el USUARIO hereda/acumula
// (color, seed, altura, floor...). `children` vacío = hoja (terminal, se materializa).
export interface Shape<A = unknown> {
  id: string
  symbol: string // 'Lot' | 'Wall' | 'Window'... mundo del usuario, no del motor
  scope: Scope
  attrs: A
  children: Shape<A>[]
  path: number[] // breadcrumb por índice del hijo, para rng determinista y reverse-eng
}