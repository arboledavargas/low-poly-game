// game/components/player/bodyParts.config.ts
export const SKIN = '#e8b98d'
export const SHIRT = '#3a9188'
export const PANTS = '#3d3d3d'
export const SLEEVE = '#2b3a8f'

// Partes fijas: no rotan, se dibujan tal cual
export const rigidParts = [
  { name: 'head',  size: [0.5, 0.5, 0.5] as [number, number, number], position: [0, 1.55, 0] as [number, number, number], color: SKIN },
  { name: 'torso', size: [0.5, 0.75, 0.3] as [number, number, number], position: [0, 1.0, 0] as [number, number, number], color: SHIRT },
]

// Extremidades: cada una define dónde está su ARTICULACIÓN (pivotPosition)
// y el tamaño/offset de la caja respecto a ese pivote
export interface Limb {
  name: string
  pivotPosition: [number, number, number] // hombro o cadera, en espacio del personaje
  size: [number, number, number]
  meshOffsetY: number // cuánto baja el mesh dentro del group (mitad del alto, negativo)
  color: string
  swingPhase: 1 | -1 // para alternar brazo/pierna opuestos
}

const ARM_LEN = 0.75
const LEG_LEN = 0.75

export const limbs: Limb[] = [
  { name: 'armLeft',  pivotPosition: [-0.35, 1.35, 0], size: [0.2, ARM_LEN, 0.2], meshOffsetY: -ARM_LEN / 2, color: SLEEVE, swingPhase: 1 },
  { name: 'armRight', pivotPosition: [0.35, 1.35, 0],  size: [0.2, ARM_LEN, 0.2], meshOffsetY: -ARM_LEN / 2, color: SLEEVE, swingPhase: -1 },

  { name: 'legLeft',  pivotPosition: [-0.13, 0.6, 0], size: [0.22, LEG_LEN, 0.22], meshOffsetY: -LEG_LEN / 2, color: PANTS, swingPhase: -1 },
  { name: 'legRight', pivotPosition: [0.13, 0.6, 0],  size: [0.22, LEG_LEN, 0.22], meshOffsetY: -LEG_LEN / 2, color: PANTS, swingPhase: 1 },
]
