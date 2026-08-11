// services/recipes/index.ts
// API pública del catálogo de recipes. Los consumidores importan SOLO desde aquí:
// no conocen la grammar ni el registry interno.

export { singleFloorSmallHouse, SINGLE_FLOOR_DEFAULTS } from './singleFloorSmallHouse.ts'
export type { SingleFloorParams, SingleFloorAttrs } from './singleFloorSmallHouse.ts'
export { registerRecipe, getRecipe, defaultRecipe } from './registry.ts'
export type { HouseRecipe } from './registry.ts'
export type {
  Recipe,
  FacadeElement,
  HouseFacade,
  RecipeFloor,
  HouseRecipeOutput,
} from './types.ts'
