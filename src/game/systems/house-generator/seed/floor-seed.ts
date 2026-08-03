import { createRng } from './seed';

export function buildFloorRng(baseX: number, baseZ: number, floorIndex: number) {
  return createRng(baseX, baseZ, floorIndex + 1); // salt distinto por piso
}
