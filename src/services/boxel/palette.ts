// services/boxel/palette.ts
// Mapa MaterialId → color. Es el ÚNICO lugar donde se conocen los materiales
// concretos; el mesher solo sabe que un id > 0 es "lleno". Colores en r,g,b 0..1.

import type { MaterialId } from './types.ts'

export interface PaletteEntry {
  id: number
  name: string
  color: readonly [number, number, number]
}

// Ids base. El core nunca los interpreta; son labels para la capa de juego.
export const MATERIAL_GROUND = 1
export const MATERIAL_BLOCK = 2
export const MATERIAL_LOT = 3
export const MATERIAL_WALL = 4
export const MATERIAL_ROOF = 5
export const MATERIAL_WINDOW = 6
// Materiales de detalle que usan los voxel assets (services/boxel/assets): marcos,
// paneles, manijas, umbrales/repisas. Viven acá porque la paleta es el ÚNICO lugar
// donde un MaterialId tiene color; los assets solo los referencian por constante.
export const MATERIAL_FRAME = 7 // marco de puerta/ventana (madera oscura)
export const MATERIAL_PANEL = 8 // panel de puerta (madera clara)
export const MATERIAL_METAL = 9 // manija, cerradura
export const MATERIAL_STONE = 10 // umbral de puerta, repisa de ventana

export const BOXEL_PALETTE: readonly PaletteEntry[] = [
  { id: MATERIAL_GROUND, name: 'ground', color: [0.33, 0.33, 0.34] },
  { id: MATERIAL_BLOCK, name: 'block', color: [0.29, 0.5, 0.24] },
  { id: MATERIAL_LOT, name: 'lot', color: [0.42, 0.62, 0.35] },
  { id: MATERIAL_WALL, name: 'wall', color: [0.76, 0.72, 0.66] },
  { id: MATERIAL_ROOF, name: 'roof', color: [0.55, 0.32, 0.22] },
  { id: MATERIAL_WINDOW, name: 'window', color: [0.45, 0.7, 0.9] },
  { id: MATERIAL_FRAME, name: 'frame', color: [0.36, 0.22, 0.12] },
  { id: MATERIAL_PANEL, name: 'panel', color: [0.6, 0.42, 0.25] },
  { id: MATERIAL_METAL, name: 'metal', color: [0.72, 0.73, 0.76] },
  { id: MATERIAL_STONE, name: 'stone', color: [0.68, 0.66, 0.62] },
]

// Color por id; ids desconocidos caen a un magenta de debug bien visible.
export function paletteColor(material: MaterialId): readonly [number, number, number] {
  return (
    BOXEL_PALETTE.find((e) => e.id === material)?.color ?? [1, 0, 1]
  )
}