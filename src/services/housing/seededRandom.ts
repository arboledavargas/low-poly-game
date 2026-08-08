// services/housing/seededRandom.ts
// RNG determinista tipo mulberry32: genera las varianzas de ancho/profundidad y
// las decisiones pseudoaleatorias (merge random). Mismo seed = mismos lotes.

export class SeededRandom {
  private state: number

  constructor(seed: number | null | undefined) {
    // Si no hay seed: usamos la hora como semilla, no reproducible.
    this.state = seed ?? Math.floor(Math.random() * 0xffffffff)
  }

  // Valores en [0, 1).
  unit(): number {
    this.state = (this.state + 0x6d2b79f5) | 0
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  between(min: number, max: number): number {
    return min + this.unit() * (max - min)
  }

  // Ancho con varianza: base * (1 + ruido). El ruido vive en [-variance, +variance].
  vary(base: number, variance: number): number {
    const noise = this.unit() * 2 - 1
    return base * (1 + noise * variance)
  }

  // Índice entero pseudoaleatorio en [0, size).
  int(size: number): number {
    return Math.floor(this.unit() * size)
  }
}