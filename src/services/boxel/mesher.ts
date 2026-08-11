// services/boxel/mesher.ts
// Mesher por-paso que convierte un Field sparse en MeshData. Regla: cada celda
// ocupada (material > 0) genera las caras hacia sus vecinos VACÍOS. Luego se
// MERGEAN las caras coplanares del mismo material (greedy por plano) en quads
// grandes, reduciendo vértices/índices. Normales explícitas por vértice = flat
// shading correcto; sin normales compartidas entre caras.
//
// Convención de ejes por plano (t1×t2 = normal, right-handed → winding CCW visto
// desde fuera):
//   +x: t1=+y, t2=+z | -x: t1=+z, t2=+y | +y: t1=+z, t2=+x
//   -y: t1=+x, t2=+z | +z: t1=+x, t2=+y | -z: t1=+y, t2=+x
// Todas las coordenadas son de celdas; el renderer escala por BOXEL_STEP.

import type { MaterialId, MeshData } from './types.ts'
import { CELL_BOUND, CELL_OFFSET, FACES } from './types.ts'
import { newMesh } from './types.ts'
import type { Field } from './field.ts'
import { paletteColor } from './palette.ts'

// Ejes tangentes t1 (u) y t2 (v) para cada cara de FACES (ver convención arriba).
const FACE_TANGENTS: readonly { u: number; v: number }[] = [
  { u: 1, v: 2 }, // +x
  { u: 2, v: 1 }, // -x
  { u: 2, v: 0 }, // +y
  { u: 0, v: 2 }, // -y
  { u: 0, v: 1 }, // +z
  { u: 1, v: 0 }, // -z
]

// Anchura del espacio 2D por plano; cubre ±CELL_BOUND + 1 (la cara límite).
const SPAN = 2 * CELL_BOUND + 2

// key2 empaqueta (u,v) de un plano en un number indexable (cabe en un Map).
function key2(u: number, v: number): number {
  return (u + CELL_OFFSET) * SPAN + (v + CELL_OFFSET)
}

// Un rectángulo ya mergaeso dentro de un plano: cara+plano fijos, origen (u0,v0),
// tamaño (w,h) y material. Genera 4 vértices y 6 índices con normal/color flat.
interface Rect {
  faceIndex: number
  u0: number
  v0: number
  w: number
  h: number
  plane: number
  material: MaterialId
}

// Pasa 1 — expone caras hacia vecinos vacíos y las agrupa por (cara, plano).
function collectFaceLayers(field: Field): Map<number, Map<number, MaterialId>> {
  const layers = new Map<number, Map<number, MaterialId>>()
  const bounds = field.bounds()
  if (bounds === null) return layers

  for (const cell of field.entries()) {
    const cx = cell.x
    const cy = cell.y
    const cz = cell.z
    for (let fi = 0; fi < FACES.length; fi++) {
      const face = FACES[fi]
      const nx = cx + face.normal[0]
      const ny = cy + face.normal[1]
      const nz = cz + face.normal[2]

      // Fuera de rango = vacío: cara del borde del mundo, visible.
      if (
        nx >= -CELL_BOUND && nx <= CELL_BOUND &&
        ny >= -CELL_BOUND && ny <= CELL_BOUND &&
        nz >= -CELL_BOUND && nz <= CELL_BOUND &&
        field.get(nx, ny, nz) > 0
      ) {
        continue // cara oculta por un vecino sólido
      }

      const tan = FACE_TANGENTS[fi]
      const c: readonly [number, number, number] = [cx, cy, cz]
      // La cara vive en el plano límite: coord+1 si +eje, coord si −eje.
      const plane = c[face.axis] + (face.sign > 0 ? 1 : 0)
      const layerKey = fi * (SPAN + 1) + (plane + CELL_OFFSET)
      let layer = layers.get(layerKey)
      if (layer === undefined) {
        layer = new Map()
        layers.set(layerKey, layer)
      }
      layer.set(key2(c[tan.u], c[tan.v]), cell.material)
    }
  }
  return layers
}

// Pasa 2 — greedy merge por capa: desde el punto mínimo (v, luego u) crece w y h
// mientras el material coincida, registra el rect y consume las celdas.
function mergeLayer(layer: Map<number, MaterialId>, rects: Rect[]): void {
  while (layer.size > 0) {
    let firstKey = Infinity
    let firstMat = 0
    for (const [k, m] of layer) {
      if (k < firstKey) {
        firstKey = k
        firstMat = m
      }
    }
    const u0 = Math.floor(firstKey / SPAN) - CELL_OFFSET
    const v0 = (firstKey % SPAN) - CELL_OFFSET

    let w = 1
    while (layer.get(key2(u0 + w, v0)) === firstMat) w++

    let h = 1
    let rowOk = true
    while (rowOk) {
      for (let dx = 0; dx < w; dx++) {
        if (layer.get(key2(u0 + dx, v0 + h)) !== firstMat) {
          rowOk = false
          break
        }
      }
      if (rowOk) h++
    }

    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        layer.delete(key2(u0 + dx, v0 + dy))
      }
    }
    rects.push({ faceIndex: 0, u0, v0, w, h, plane: 0, material: firstMat })
  }
}

// Pasa 3 — vierte cada rect a MeshData: 4 vértices con normal = cara, color del
// material, e índices [0,1,2, 0,2,3] (winding por la convención right-handed).
function emitQuad(mesh: MeshData, rect: Rect): void {
  const face = FACES[rect.faceIndex]
  const tan = FACE_TANGENTS[rect.faceIndex]
  const n = face.normal
  const color = paletteColor(rect.material)

  // a en (plane, u0, v0); b en (plane, u0+w, v0); c en (plane, u0+w, v0+h);
  // d en (plane, u0, v0+h), con (plane) en el eje de la cara y las otras dos
  // coords según los tangentes u/v.
  const mk = (du: number, dv: number): number[] => {
    const p: number[] = [rect.plane, rect.u0, rect.v0]
    p[tan.u] = rect.u0 + du
    p[tan.v] = rect.v0 + dv
    p[face.axis] = rect.plane
    return p
  }
  const a = mk(0, 0)
  const b = mk(rect.w, 0)
  const c = mk(rect.w, rect.h)
  const d = mk(0, rect.h)

  const base = mesh.positions.length / 3
  for (const p of [a, b, c, d]) {
    mesh.positions.push(p[0], p[1], p[2])
    mesh.normals.push(n[0], n[1], n[2])
    mesh.colors.push(color[0], color[1], color[2])
    mesh.materials.push(rect.material)
  }
  mesh.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

// API pública: Field → MeshData ya mergaedo.
export function buildMesh(field: Field): MeshData {
  const mesh = newMesh()
  const layers = collectFaceLayers(field)
  for (const [layerKey, layer] of layers) {
    const rects: Rect[] = []
    mergeLayer(layer, rects)
    for (const rect of rects) {
      // Reconstruimos faceIndex y plane desde la clave de capa.
      rect.faceIndex = Math.floor(layerKey / (SPAN + 1))
      rect.plane = (layerKey % (SPAN + 1)) - CELL_OFFSET
      emitQuad(mesh, rect)
    }
  }
  return mesh
}