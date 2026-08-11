// game/components/city/massingVoxelizer.ts
// Convierte los massings del blackboard (salida semántica de las recipes: pisos +
// fachada) a celdas del campo boxel. Es el ÚNICO lugar donde metros → celdas para las
// casas:
//
//   1. Las paredes se rasterizan contra el polígono del piso (pointInRing): cada
//      columna del footprint se rellena con MATERIAL_WALL de base a techo.
//   2. La fila superior del último piso se pinta MATERIAL_ROOF (la losa).
//   3. Los huecos de la fachada (puerta/ventanas) se ESTAMPAN en la cara frontal
//      consultando los voxel assets (services/boxel/assets): ahí vive el detalle
//      (marcos, manijas, repisas) que la recipe ni conoce.
//
// La base de la casa se ancla a la elevación MÍNIMA de las esquinas del footprint
// (heightAt − baseY + lift): la casa se "sienta" en el punto más bajo del lote.

import type { Field } from '../../../services/boxel/field.ts'
import { MATERIAL_ROOF, MATERIAL_WALL } from '../../../services/boxel/palette.ts'
import { toCell, toWorld } from '../../../services/boxel/grid.ts'
import { getAsset } from '../../../services/boxel/assets/index.ts'
import type { SurfaceModel } from '../../../services/terrain/surfaceModel.ts'
import { pointInRing } from '../../../services/terrain/drape.ts'
import type { Point2D } from '../../../services/geometry/types.ts'
import type { FacadeElement } from '../../../services/recipes/index.ts'

// Entrada que SOLO se lee (las entradas del blackboard llegan deep-readonly por el
// snapshot de Valtio): pisos + fachada con arrays readonly.
export interface VoxelizedMassing {
  floors: readonly VoxelizedFloor[]
  facade: VoxelizedFacade
}

export interface VoxelizedFloor {
  polygon: readonly Point2D[]
  baseY: number
  topY: number
}

export interface VoxelizedFacade {
  originZ: number
  door: FacadeElement | null
  windows: readonly FacadeElement[]
}

export interface VoxelizeOptions {
  surface: SurfaceModel
  // heightAt(0,0): ancla el mundo para que el origen del juego quede en y≈0.
  baseY: number
  // Elevación de la base sobre el terreno (evita z-fight con el relleno del lote).
  lift: number
}

export function voxelizeMassingInto(field: Field, massing: VoxelizedMassing, opts: VoxelizeOptions): void {
  const { surface, baseY, lift } = opts
  const { floors, facade } = massing
  if (floors.length === 0) return

  const base = footprintBaseY(floors[0].polygon, surface, baseY, lift)

  // Paredes sólidas: cada piso llena su volumen contra el polígono del piso.
  for (const floor of floors) {
    const y0 = toCell(base + floor.baseY)
    const y1 = toCell(base + floor.topY)
    if (y1 <= y0) continue
    fillColumns(field, floor.polygon, y0, y1, MATERIAL_WALL)
  }

  // Losa: la fila superior del último piso es el techo (cara de arriba + banda).
  const top = floors[floors.length - 1]
  const yRoof = toCell(base + top.topY) - 1
  fillColumns(field, top.polygon, yRoof, yRoof + 1, MATERIAL_ROOF)

  stampFacade(field, facade, base)
}

// Elevación del suelo de la casa: la esquina MÁS BAJA del footprint (menos baseY,
// más lift). Así la casa se hunde levemente en la loma y no flota.
function footprintBaseY(polygon: readonly Point2D[], surface: SurfaceModel, baseY: number, lift: number): number {
  let min = Infinity
  for (const p of polygon) {
    const h = surface.heightAt(p.x, p.z) - baseY
    if (h < min) min = h
  }
  return min + lift
}

// Rellena con `material` todas las columnas (x,z) cuyo centro cae dentro del polígono,
// para y ∈ [y0, y1).
function fillColumns(field: Field, polygon: readonly Point2D[], y0: number, y1: number, material: number): void {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const p of polygon) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.z < minZ) minZ = p.z
    if (p.z > maxZ) maxZ = p.z
  }
  for (let cx = toCell(minX); cx <= toCell(maxX); cx++) {
    for (let cz = toCell(minZ); cz <= toCell(maxZ); cz++) {
      if (!pointInRing(toWorld(cx), toWorld(cz), polygon)) continue
      for (let y = y0; y < y1; y++) field.set(cx, y, cz, material)
    }
  }
}

// Estampa los huecos de la fachada sobre la cara frontal (z = originZ): convierte el
// hueco a celdas, pide el asset de su kind y copia la retícula celda a celda. Los
// materiales del asset pisan el MATERIAL_WALL de la pared; la cara frontal muestra el
// detalle y el resto del bloque sigue siendo muro.
function stampFacade(field: Field, facade: VoxelizedFacade, base: number): void {
  const z = toCell(facade.originZ)
  const elements: readonly FacadeElement[] = facade.door ? [facade.door, ...facade.windows] : facade.windows

  for (const el of elements) {
    // Ojo: el.x ya es X del MUNDO (el materializer suma el origen del footprint); el.y
    // es relativa al nivel del lote (0 = base de la casa).
    const x0 = toCell(el.x)
    const x1 = toCell(el.x + el.width)
    const y0 = toCell(base + el.y)
    const y1 = toCell(base + el.y + el.height)
    const W = x1 - x0
    const H = y1 - y0
    if (W < 1 || H < 1) continue

    const generator = getAsset(el.kind)
    if (!generator) continue
    const stamp = generator({ width: W, height: H })

    for (let sy = 0; sy < stamp.height && sy < H; sy++) {
      for (let sx = 0; sx < stamp.width && sx < W; sx++) {
        const material = stamp.cells[sy][sx]
        if (material > 0) field.set(x0 + sx, y0 + sy, z, material)
      }
    }
  }
}
