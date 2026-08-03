// doorRegistry.ts
import type { DoorType, Placement } from "./types";

const DOOR_W = 1.0;
const DOOR_H = 2.1;
const GARAGE_W = 2.6;
const GARAGE_H = 2.2;
const MARGIN = 0.4; // distancia mínima al borde de la pared

type doorRegistry = Record<
  DoorType,
  (wallWidth: number) => Placement
>

export const doorRegistry: doorRegistry  = {
  center: (w) => ({ x: w / 2 - DOOR_W / 2, y: 0, width: DOOR_W, height: DOOR_H }),
  "side-left": () => ({ x: MARGIN, y: 0, width: DOOR_W, height: DOOR_H }),
  "side-right": (w) => ({ x: w - MARGIN - DOOR_W, y: 0, width: DOOR_W, height: DOOR_H }),
  garage: () => ({ x: MARGIN, y: 0, width: GARAGE_W, height: GARAGE_H }),
};

export function resolveDoor(type: DoorType, wallWidth: number): Placement {
  return doorRegistry[type](wallWidth);
}
