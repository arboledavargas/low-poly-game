// services/shapeGrammar/rng.ts
// Generador determinista del motor: un mulberry32 (misma familia que el resto del
// proyecto). La clave es `fork`: cada hijo del árbol deriva su propia secuencia a
// partir de la semilla del padre + un índice, de modo que TODO el árbol sea
// reproducible con un solo seed raíz y el orden de exploración.

export interface Rng {
  next(): number // [0, 1)
  fork(salt: number): Rng
}

export function createRng(seed: number): Rng {
  let h = seed >>> 0

  const next = (): number => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const fork = (salt: number): Rng => {
    const childSeed = Math.imul(h, 0x85ebca6b) ^ (salt * 0xc2b2ae35) ^ h
    return createRng(childSeed >>> 0)
  }

  return { next, fork }
}

export function pickIndex<T>(rng: Rng, options: T[]): T {
  return options[Math.floor(rng.next() * options.length)]
}