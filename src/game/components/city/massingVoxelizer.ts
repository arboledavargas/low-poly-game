// game/components/city/massingVoxelizer.ts
// Convierte los massings del blackboard (salida semántica de las recipes: pisos +
// fachada) a celdas del campo boxel. Es el ÚNICO lugar donde metros → celdas para las
// casas. Trabaja en el MARCO LOCAL de cada casa (u/v del OBB, ver HouseFrame): así las
// paredes quedan rectas aunque el lote esté rotado en el mundo — voxelizar el polígono
// rotado sobre la rejilla GLOBAL produciría "escalones" (sierras) en cada muro.
//
//   1. Las paredes se rasterizan contra el polígono local del piso (point-in-ring
//      INCLUSIVO: las celdas con centro sobre el borde cuentan — el borde v=0 de la
//      fachada es exactamente el OBB). Cada columna se rellena con MATERIAL_WALL.
//   2. La fila superior del último piso se pinta MATERIAL_ROOF (la losa).
//   3. Los huecos de la fachada (puerta/ventanas) se ESTAMPAN en v=0 consultando los
//      voxel assets (services/boxel/assets): ahí vive el detalle (marcos, manijas,
//      repisas) que la recipe ni conoce.
//
// La base de la casa se ancla a la elevación MÍNIMA de las esquinas del footprint
// (heightAt en MUNDO − baseY + lift): el Y es el up del mundo, no rota con el marco.

import type { Field } from '../../../services/boxel/field.ts'
import { MATERIAL_ROOF, MATERIAL_WALL } from '../../../services/boxel/palette.ts'
import { toCell, toWorld } from '../../../services/boxel/grid.ts'
import { getAsset } from '../../../services/boxel/assets/index.ts'
import type { SurfaceModel } from '../../../services/terrain/surfaceModel.ts'
import { pointInRing } from '../../../services/terrain/drape.ts'
import { toWorldPoint } from '../../../services/geometry/obb.ts'
import type { HouseFrame, Point2D } from '../../../services/geometry/types.ts'
import type { FacadeElement } from '../../../services/recipes/index.ts'

// Entrada que SOLO se lee (las entradas del blackboard llegan deep-readonly por el
// snapshot de Valtio): pisos + fachada con arrays readonly, ya en coords locales.
export interface VoxelizedMassing {
  frame: HouseFrame
  floors: readonly VoxelizedFloor[]
  facade: VoxelizedFacade
}

export interface VoxelizedFloor {
  polygon: readonly Point2D[] // u/v local
  baseY: number
  topY: number
}

export interface VoxelizedFacade {
  originZ: number // 0 local: el muro frontal es el borde v=0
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
  const { frame, floors, facade } = massing
  if (floors.length === 0) return

  const base = footprintBaseY(floors[0].polygon, frame, surface, baseY, lift)

  // Paredes sólidas: cada piso llena su volumen contra el polígono local del piso.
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

// Elevación del suelo de la casa: la esquina MÁS BAJA del footprint (pasado a MUNDO
// por el frame para samplear el DEM, menos baseY, más lift). Así la casa se hunde
// levemente en la loma y no flota.
function footprintBaseY(
  polygonLocal: readonly Point2D[],
  frame: HouseFrame,
  surface: SurfaceModel,
  baseY: number,
  lift: number,
): number {
  let min = Infinity
  for (const p of polygonLocal) {
    const w = toWorldPoint(frame, p)
    const h = surface.heightAt(w.x, w.z) - baseY
    if (h < min) min = h
  }
  return min + lift
}

// Rellena con `material` todas las columnas (x,z) locales cuyo centro cae dentro del
// polígono (o exactamente sobre su borde), para y ∈ [y0, y1).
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
      if (!pointInRingInclusive(toWorld(cx), toWorld(cz), polygon)) continue
      for (let y = y0; y < y1; y++) field.set(cx, y, cz, material)
    }
  }
}

// point-in-ring INCLUSIVO: además del ray-casting de pointInRing, las celdas cuyo
// centro cae exactamente sobre un borde cuentan como dentro. En el marco local el
// borde v=0 (fachada) y u=0 caen sobre centros de celda exactos; sin esto la primera
// fila de muro no se llena y la puerta quedaría flotando.
function onRing(px: number, pz: number, ring: readonly Point2D[]): boolean {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j]
    const b = ring[i]
    const cross = (b.x - a.x) * (pz - a.z) - (b.z - a.z) * (px - a.x)
    if (Math.abs(cross) > 1e-9) continue
    if (px < Math.min(a.x, b.x) - 1e-9 || px > Math.max(a.x, b.x) + 1e-9) continue
    if (pz < Math.min(a.z, b.z) - 1e-9 || pz > Math.max(a.z, b.z) + 1e-9) continue
    return true
  }
  return false
}

function pointInRingInclusive(px: number, pz: number, ring: readonly Point2D[]): boolean {
  if (onRing(px, pz, ring)) return true
  return pointInRing(px, pz, ring)
}

// Estampa los huecos de la fachada sobre el muro frontal (v=0 local): convierte el
// hueco (ya en u local) a celdas, pide el asset de su kind y copia la retícula celda
// a celda. Los materiales del asset pisan el MATERIAL_WALL de la pared.
function stampFacade(field: Field, facade: VoxelizedFacade, base: number): void {
  const z = toCell(facade.originZ)
  const elements: readonly FacadeElement[] = facade.door ? [facade.door, ...facade.windows] : facade.windows

  for (const el of elements) {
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
