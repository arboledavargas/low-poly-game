// services/boxel/grid.ts
// Conversión metros ↔ celdas de la rejilla mundial. Resolución FIJA de 20 cm: el
// core del boxel trabaja en celdas enteras y SOLO aquí se sabe cuánto mide una.
// BOXEL_STEP está documentado y no cambia en runtime (los chunks/capas que algún
// día existan se mueven por multiples de celda, no recalibran la rejilla).

// Metros que ocupa una celda (resolución fija).
export const BOXEL_STEP = 0.2

export const CELLS_PER_METER = 1 / BOXEL_STEP

// Millón de metros de un valor en metros a celdas enteras (redondeo al vecino más
// cercano). El rango válido lo garantiza GRID_BOUND en grid-space (ver field.ts).
export function toCell(valueMeters: number): number {
  return Math.round(valueMeters * CELLS_PER_METER)
}

// De vuelta: celdas → metros. El centro de la celda c está en c * BOXEL_STEP.
export function toWorld(valueCells: number): number {
  return valueCells * BOXEL_STEP
}