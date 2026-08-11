// services/recipes/types.ts
// Contrato de "Recipe": una gramática de casa empaquetada junto con su materializer
// y sus parámetros, lista para usar desde el catálogo (registry). CERO dependencias
// del layer de ciudad: solo el core de shapeGrammar y los tipos de geometría pura.
//
// La Recipe es la INTERFAZ PÚBLICA de un edificio ("dame una casita de 1 piso"); la
// gramática interna (split/when/choose) es el detalle de implementación que el resto
// del juego no necesita entender.

import type { Point2D } from '../geometry/types.ts'
import type { Shape } from '../shapeGrammar/types.ts'

export interface Recipe<Params, Out> {
  // id único en el catálogo (ej. 'single-floor-small-house').
  id: string
  // Parámetros que expone la recipe al usuario final (alturas, anchos, estilos...).
  params: Params
  // Símbolo que espera el root shape (ej. 'Building') — el arquitecto lo usa al crear
  // el root a partir del footprint.
  rootSymbol: string
  // Corre la gramática (reglas cerradas sobre `params`) sobre el root con una semilla.
  derive(root: Shape, seed: number): Shape
  // Árbol derivado + footprint → datos semánticos listos para el renderer.
  materialize(tree: Shape, footprint: readonly Point2D[]): Out
}

// Un hueco en la fachada: puerta o ventana. Coordenadas en el MUNDO (X/Z plano de
// fachada, Y altura sobre el nivel del lote). `x` = esquina izquierda del hueco,
// `y` = base del hueco (0 para la puerta, sillín para la ventana).
export interface FacadeElement {
  kind: 'door' | 'window'
  x: number
  y: number
  width: number
  height: number
}

// Fachada frontal de la casa (el muro que da a la calle): el plano donde se dibujan
// la puerta y las ventanas. `originX`/`originZ` es la esquina inferior izquierda del
// muro; `width`/`height` su tamaño total.
export interface HouseFacade {
  originX: number
  originZ: number
  width: number
  height: number
  door: FacadeElement | null
  windows: FacadeElement[]
}

// Piso materializado (estructuralmente idéntico a MassingFloor del blackboard).
export interface RecipeFloor {
  index: number // 0 = planta baja
  polygon: Point2D[] // cerrado, X/Z mundo
  baseY: number
  topY: number
  height: number
  area: number
}

// Salida semántica de las recipes de casa (hoy solo floors + facade).
export interface HouseRecipeOutput {
  floors: RecipeFloor[]
  facade: HouseFacade
}
