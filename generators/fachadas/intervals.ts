// intervals.ts
import { Interval } from "./types";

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
