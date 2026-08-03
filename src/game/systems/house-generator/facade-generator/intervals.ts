// intervals.ts
import type { Interval } from "./types";

const EDGE_MARGIN = 0.3; // no pegar ventanas justo al borde de la pared

export function getFreeIntervals(
  wallWidth: number,
  occupied: Interval[]
): Interval[] {
  // ordenamos los intervalos ocupados de izquierda a derecha
  const sorted = [...occupied].sort((a, b) => a.start - b.start);

  const free: Interval[] = [];
  let cursor = EDGE_MARGIN;

  for (const seg of sorted) {
    if (seg.start > cursor) {
      free.push({ start: cursor, end: seg.start });
    }
    cursor = Math.max(cursor, seg.end);
  }

  if (cursor < wallWidth - EDGE_MARGIN) {
    free.push({ start: cursor, end: wallWidth - EDGE_MARGIN });
  }

  return free.filter((f) => f.end - f.start > 0.3); // descarta huecos inútiles
}

export function widthOf(i: Interval) {
  return i.end - i.start;
}

export function centerOf(i: Interval) {
  return (i.start + i.end) / 2;
}

export function columnsToIntervals(
  columns: number[],
  wallWidth: number
): Interval[] {
  // 1. Ordenamos las columnas de izquierda a derecha por si acaso
  const sorted = [...columns].sort((a, b) => a - b);

  // 2. Definimos los límites usando los bordes de la pared (0 y wallWidth)
  // Usamos Set para evitar duplicados si la grilla ya incluye el 0 o el wallWidth
  const boundaries = Array.from(new Set([0, ...sorted, wallWidth])).sort((a, b) => a - b);

  const intervals: Interval[] = [];

  // 3. Creamos un intervalo (vano) entre cada par de límites consecutivos
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];

    // Ignoramos huecos demasiado pequeños en los que no cabría una ventana
    if (end - start > 0.3) {
      intervals.push({ start, end });
    }
  }

  return intervals;
}
