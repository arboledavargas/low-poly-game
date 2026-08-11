// services/boxel/assets/types.ts
// Voxel assets: patrones 2D ("stamps") que se estampan sobre la cara de un muro. Un
// asset es una REGLA GENERATIVA que, dado el tamaño en celdas que ocupa el elemento en
// la fachada, devuelve la retícula de materiales celda por celda.
//
// Acá vive TODO el detalle pequeño que la recipe no conoce: marcos, paneles, manijas,
// umbrales, repisas. El materializer (recipes) solo dice "hay una puerta de X×Y m"; el
// voxelizer pide "dame la puerta de 7×11" y la estampa. El asset decide cómo se ve.
//
// CERO dependencias externas, igual que el resto del core boxel: solo importa
// constantes de la paleta. La fila 0 de `cells` es la BASE del elemento (y = 0).

import type { MaterialId } from '../types.ts'

// Patrón ya generado. `cells[fila][col]` → MaterialId; 0 = no estampa nada (deja la
// pared del material base). La fila 0 es la base del elemento (la puerta se apoya en 0).
export interface Stamp {
  width: number // celdas
  height: number // celdas
  cells: MaterialId[][]
}

// Tamaño en CELDAS que el elemento ocupa en la fachada (ya convertido de metros).
export interface AssetOptions {
  width: number
  height: number
}

export type AssetGenerator = (opts: AssetOptions) => Stamp
