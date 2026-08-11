// services/city/index.ts
// API pública del servicio Ciudad (core de la casa): eventos + arquitectos + board.
// La UI importa SOLO desde aquí: no conoce el bus ni las clases internas.

export { bootstrapCity } from './bootstrap.ts'
export { cityBlackboard } from './blackboard.ts'
export type {
  CityStatus,
  BlockBoardEntry,
  LotBoardEntry,
  SidewalkBoardEntry,
  FunctionalZoneBoardEntry,
  MassingBoardEntry,
  MassingFloor,
} from './blackboard.ts'
export type { CityEvents } from '../events/types.ts'
export { hashString, housingOptionsFor } from './housingConfig.ts'
export { getRecipe, defaultRecipe, registerRecipe } from '../recipes/index.ts'
export type { HouseRecipe } from '../recipes/index.ts'
export type {
  Recipe,
  FacadeElement,
  HouseFacade,
  HouseRecipeOutput,
} from '../recipes/index.ts'