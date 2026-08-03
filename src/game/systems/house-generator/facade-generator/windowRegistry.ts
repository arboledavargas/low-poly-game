// windowRegistry.ts
import type { WindowType, Placement, Interval } from "./types";
import { widthOf, centerOf } from "./intervals";

const SMALL_W = 0.6, SMALL_H = 0.7;
const LARGE_W = 1.4, LARGE_H = 1.1;
const MED_W = 0.9, MED_H = 0.9;
const SILL_Y = 1.1; // altura del alféizar

function placeCentered(interval: Interval, w: number, h: number): Placement {
  return { x: centerOf(interval) - w / 2, y: SILL_Y, width: w, height: h };
}

type windowRegistry = Record<
  WindowType,
  (free: Interval[]) => Placement[]
>

export const windowRegistry = {
  none: () => [],

  "small-opposite": (free: Interval[]) => {
    const biggest = [...free].sort((a, b) => widthOf(b) - widthOf(a))[0];
    if (!biggest || widthOf(biggest) < SMALL_W) return [];
    return [placeCentered(biggest, SMALL_W, SMALL_H)];
  },

  "large-opposite": (free: Interval[]) => {
    const biggest = [...free].sort((a, b) => widthOf(b) - widthOf(a))[0];
    if (!biggest || widthOf(biggest) < LARGE_W) return [];
    return [placeCentered(biggest, LARGE_W, LARGE_H)];
  },

  two: (free: Interval[]) => {
    // caso puerta centrada: hay 2 tramos libres → una ventana en cada uno
    if (free.length >= 2) {
      const sorted = [...free].sort((a, b) => widthOf(b) - widthOf(a));
      return sorted.slice(0, 2).map((i) => placeCentered(i, MED_W, MED_H));
    }
    // caso puerta lateral: hay 1 solo tramo libre grande → dos ventanas repartidas dentro
    const only = free[0];
    if (!only || widthOf(only) < MED_W * 2 + 0.3) return [];
    const third = widthOf(only) / 3;
    const left: Interval = { start: only.start, end: only.start + third };
    const right: Interval = { start: only.end - third, end: only.end };
    return [placeCentered(left, MED_W, MED_H), placeCentered(right, MED_W, MED_H)];
  },
};

export function resolveWindows(type: WindowType, free: Interval[]): Placement[] {
  return windowRegistry[type](free);
}
