// services/boxel/assets/door.ts
// Voxel asset de la PUERTA: una retícula 7×11 (1.4 × 2.2 m a 20 cm/celda) con marco,
// panel y manija — el detalle que una recipe nunca produce. Reglas generativas: el
// marco es el perímetro, el umbral es piedra, la manija vive a ~1/3 del borde derecho.
//
//   F F F F F F F    dintel (marco)
//   F P P P P P F    jamba + panel
//   F P P P P P F
//   F P P P P P F
//   F P P P P P F
//   F P P P K P F    manija (metal)
//   F P P P P P F
//   F P P P P P F
//   F P P P P P F
//   F P P P P P F
//   T T T T T T T    umbral (piedra)
//
// La regla escala a cualquier tamaño: si el hueco es grande se dibuja un marco interno
// de panel; si es chico, solo perímetro + manija. Los materiales los define el asset;
// la paleta solo les da color.

import { MATERIAL_FRAME, MATERIAL_METAL, MATERIAL_PANEL, MATERIAL_STONE } from '../palette.ts'
import type { AssetGenerator, Stamp } from './types.ts'

export const makeDoor: AssetGenerator = ({ width, height }): Stamp => {
  const W = Math.max(2, width)
  const H = Math.max(2, height)
  const cells: number[][] = []

  for (let y = 0; y < H; y++) {
    const row = new Array<number>(W).fill(MATERIAL_PANEL)
    if (y === 0) {
      row.fill(MATERIAL_STONE) // umbral: la puerta se apoya en piedra
    } else if (y === H - 1) {
      row.fill(MATERIAL_FRAME) // dintel: madera de arriba a abajo
    } else {
      row[0] = MATERIAL_FRAME // jamba izquierda
      row[W - 1] = MATERIAL_FRAME // jamba derecha
    }
    cells.push(row)
  }

  // Marco interno de panel (la típica puerta entablerada): un rectángulo de marco a
  // 2 celdas del borde que deja el centro como panel. Solo si el hueco es grande.
  if (W >= 9 && H >= 9) {
    for (let y = 3; y <= H - 4; y++) {
      for (let x = 2; x <= W - 3; x++) {
        const isEdge = y === 3 || y === H - 4 || x === 2 || x === W - 3
        cells[y][x] = isEdge ? MATERIAL_FRAME : MATERIAL_PANEL
      }
    }
  }

  // Manija: un solo boxel de metal a ~45% de la altura, a 2 celdas de la jamba derecha.
  if (W >= 5 && H >= 6) {
    const knobY = Math.min(H - 3, Math.max(2, Math.round(H * 0.45)))
    cells[knobY][W - 3] = MATERIAL_METAL
  }

  return { width: W, height: H, cells }
}
