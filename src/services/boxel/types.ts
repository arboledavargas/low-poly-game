// services/boxel/types.ts
// Core del boxel engine. CERO dependencias externas. Trabaja en CELDAS enteras de la
// rejilla mundial (ver grid.ts para la conversión 20 cm) — no conoce ni metros ni
// polígonos ni chunks. Produce geometría plana (positions/indices/normals/colors)
// lista para que un renderer (game layer) la empaque en BufferGeometry.

// Celda entera de la rejilla. Ej. (0,0,0) = centro; (5,0,0) = 1 m en +x (a 20 cm/celda).
export interface BoxelCoord {
  x: number // celda entera
  y: number
  z: number
}

// Material de una celda. 0 = vacío (ninguna celda guardada); 1..N = materiales
// concretos (pared, ventana, puerta, techo...) mapeados por `palette.ts`.
export type MaterialId = number

// Una cara de un boxel: la dirección (normal unitaria en el eje) y el signo hacia el
// que apunta. El vecino de un boxel en esa cara es coord + normal.
export interface Face {
  normal: [number, number, number] // (1,0,0) | (-1,0,0) | ... 6 direcciones
  axis: 0 | 1 | 2 // 0=x, 1=y, 2=z — el eje de la cara
  sign: 1 | -1 // +1 = cara "hacia +eje", -1 = hacia −eje
}

export const FACES: readonly Face[] = [
  { normal: [+1, 0, 0], axis: 0, sign: +1 },
  { normal: [-1, 0, 0], axis: 0, sign: -1 },
  { normal: [0, +1, 0], axis: 1, sign: +1 },
  { normal: [0, -1, 0], axis: 1, sign: -1 },
  { normal: [0, 0, +1], axis: 2, sign: +1 },
  { normal: [0, 0, -1], axis: 2, sign: -1 },
]

// Malla plana de boxels (por-material, ya cortado y mergeado). Arrays paralelos:
//   positions[i*3 + {0,1,2}] = vertice i (x,y,z en CELDAS)
//   indices: triángulos sobre los vértices.
//   normals[i*3 + {0,1,2}] = normal explícita por vértice (flat shading correcto).
//   colors[i*3 + {0,1,2}] = color del material (r,g,b en 0..1).
//   materials[i] = MaterialId del vértice (para debug/exportar al store).
// El símbolo se mantiene en celdas; el renderer escala por BOXEL_STEP en grid.ts.
export interface MeshData {
  positions: number[]
  indices: number[]
  normals: number[]
  colors: number[]
  materials: number[]
}

export function newMesh(): MeshData {
  return { positions: [], indices: [], normals: [], colors: [], materials: [] }
}

// Bounds documentados del packing de celdas (ver field.ts). ±1250 m a 20 cm/celda =
// ±6250 celdas por eje. Fuera de esto, packCell lanza.
export const CELL_BOUND = 6250
export const CELL_OFFSET = CELL_BOUND
export const CELL_BITS = 14 // 2^14 = 16384 ≥ 2*6250+1
export const CELL_MASK = (1 << CELL_BITS) - 1
export const CELL_RANGE_BIGINT = 1n << BigInt(CELL_BITS)