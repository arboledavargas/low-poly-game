// services/boxel/assets/window.ts
// Voxel asset de la VENTANA: marco de madera, vidrio y repisa de piedra abajo. Para
// huecos grandes se agregan maineles (la cruz central clásica). Regla generativa: el
// perímetro es marco, la fila base es repisa de piedra, el interior es vidrio.

import { MATERIAL_FRAME, MATERIAL_STONE, MATERIAL_WINDOW } from '../palette.ts'
import type { AssetGenerator, Stamp } from './types.ts'

export const makeWindow: AssetGenerator = ({ width, height }): Stamp => {
  const W = Math.max(3, width)
  const H = Math.max(3, height)
  const cells: number[][] = []

  for (let y = 0; y < H; y++) {
    const row = new Array<number>(W).fill(MATERIAL_WINDOW)
    if (y === 0) {
      row.fill(MATERIAL_STONE) // repisa (alféizar)
    } else if (y === H - 1) {
      row.fill(MATERIAL_FRAME) // dintel
    } else {
      row[0] = MATERIAL_FRAME // jamba izquierda
      row[W - 1] = MATERIAL_FRAME // jamba derecha
    }
    cells.push(row)
  }

  // Maineles: la cruz central de la ventana si el vidrio es grande.
  if (W >= 9) {
    const mx = Math.floor(W / 2)
    for (let y = 1; y < H - 1; y++) cells[y][mx] = MATERIAL_FRAME
  }
  if (H >= 9) {
    const my = Math.floor(H / 2)
    for (let x = 1; x < W - 1; x++) cells[my][x] = MATERIAL_FRAME
  }

  return { width: W, height: H, cells }
}
