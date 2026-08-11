// services/shapeGrammar/scope.ts
// Implementación concreta de `Scope` basada en un RECT local más un FRAME.
// Pura matemática de cajas: el motor nunca toca polígonos en este archivo.

import type { Axis, Frame, Rect, Scope, Vec2 } from './types.ts'

// Frame identidad: origen en (0,0), u = +x, v = +y. Sirve como raíz plana de todo
// árbol que no tenga geometría "de verdad" todavía (la caja se aprieta al frame real
// cuando el adapter de entrada se lo dice).
export const identityFrame: Frame = {
  origin: { x: 0, y: 0 },
  basis: { u: { x: 1, y: 0 }, v: { x: 0, y: 1 } },
}

export class RectScope implements Scope {
  rect: Rect
  frame: Frame

  constructor(rect: Rect, frame: Frame) {
    this.rect = rect
    this.frame = frame
  }

  size(axis: Axis): number {
    if (axis === 'u') return this.rect.u
    if (axis === 'v') return this.rect.v
    return this.rect.w
  }

  slice(axis: Axis, from: number, to: number): Scope {
    return new RectScope(sliceRect(this.rect, axis, from, to), this.frame)
  }
}

// Corta un rect a lo largo de un eje. Los boundaries se claman al tamaño (un split
// que no consume nunca recorta a [0,0] y el motor lo descarta como no-progreso).
export function sliceRect(rect: Rect, axis: Axis, from: number, to: number): Rect {
  const start = Math.max(0, Math.min(from, to))
  const end = Math.max(start, Math.min(to, rect[axis]))
  const size = end - start
  if (axis === 'u') {
    return { ...rect, u: size, ox: rect.ox + start }
  }
  if (axis === 'v') {
    return { ...rect, v: size, oy: rect.oy + start }
  }
  return { ...rect, w: size, oz: rect.oz + start }
}

// Crea un scope rect desde tamaño (para gramáticas que no arrancan de un polígono).
// `w` es opcional (2D por defecto); el frame se mantiene en el plano u/v.
export function scopeFromSize(u: number, v: number, w = 0, frame: Frame = identityFrame): Scope {
  return new RectScope({ u, v, w, ox: 0, oy: 0, oz: 0 }, frame)
}

// Eleva un scope a una altura dada: mismo plano u/v/frame, `w` = height (oz se
// conserva, útil para pisos ya apilados). Es el motor de `extrude`.
export function scopeWithHeight(scope: Scope, height: number): Scope {
  return new RectScope({ ...scope.rect, w: height }, scope.frame)
}

// Parte el scope por un eje: mismo frame, rect recortado a [from, to).
export function subScope(scope: Scope, axis: Axis, from: number, to: number): Scope {
  return scope.slice(axis, from, to)
}

export const AXES: Axis[] = ['u', 'v', 'w']

export function otherAxis(axis: Axis): Axis {
  if (axis === 'u') return 'v'
  if (axis === 'v') return 'w'
  return 'u'
}

export function rectOf(scope: Scope): Rect {
  return scope.rect
}

// Solo plano u/v: el frame es 2D (2.5D — w no rota). Si el día de mañana hacen falta
// helpers en altura, vivirá en el adapter/massing, no en el core.
export function basisVector(frame: Frame, axis: 'u' | 'v'): Vec2 {
  return frame.basis[axis]
}

export function frameOrigin(frame: Frame): Vec2 {
  return frame.origin
}

// Convierte un rect local (del frame del scope) a puntos del MUNDO del padre: cada
// esquina del rect proyectada por el frame. NO recorta geometría: solo devuelve los
// 8 puntos del bbox del scope en el mundo del padre. El materializer decide qué tomar.
// Orden: u0v0, u1v0, u1v1, u0v1 (cerrado sobre el primero). Solo se usa en debug/desde
// el adapter; el core no lo necesita para derivar.
export function rectToWorld(scope: Scope): Vec2[] {
  const f = scope.frame
  const r = scope.rect
  const corner = (u: number, v: number): Vec2 => ({
    x: f.origin.x + f.basis.u.x * (r.ox + u) + f.basis.v.x * (r.oy + v),
    y: f.origin.y + f.basis.u.y * (r.ox + u) + f.basis.v.y * (r.oy + v),
  })
  return [corner(0, 0), corner(r.u, 0), corner(r.u, r.v), corner(0, r.v), corner(0, 0)]
}