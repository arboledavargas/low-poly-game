// services/recipes/registry.ts
// Catálogo de recipes disponibles. Cada recipe se registra por `id`; los consumidores
// (MassingArchitect) piden la que necesitan sin importar la grammar interna. Es la
// "tienda de tipologías": mañana se añaden officeTower.ts, warehouse.ts, etc.
//
// Tipado: el catálogo guarda `Recipe<unknown, HouseRecipeOutput>` (todas las recipes de
// casa comparten la salida semántica). `getRecipe` devuelve la recipe ya tipada hacia
// su salida, sin necesidad de cast en el consumidor.

import type { HouseRecipeOutput, Recipe } from './types.ts'
import { singleFloorSmallHouse } from './singleFloorSmallHouse.ts'

export type HouseRecipe = Recipe<unknown, HouseRecipeOutput>

const recipes = new Map<string, HouseRecipe>()

export function registerRecipe(recipe: HouseRecipe): void {
  recipes.set(recipe.id, recipe)
}

export function getRecipe(id: string): HouseRecipe | undefined {
  return recipes.get(id)
}

// La recipe por defecto para un footprint sin tipología asignada.
export function defaultRecipe(): HouseRecipe {
  return recipes.get('single-floor-small-house') ?? singleFloorSmallHouse
}

registerRecipe(singleFloorSmallHouse)
