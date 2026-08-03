import type { BuildingContext } from './types'

type Stage = (ctx: BuildingContext, recipe: BuildingRecipe) => BuildingContext;

const pipeline: Stage[] = [
  generateMassing,
  generateFacade,
  generateRoof,
  addDetails, // balcones, cornisas, AC units, etc
];

function buildBuilding(recipe: BuildingRecipe, seed: number) {
  let ctx = createContext(seed);
  for (const stage of pipeline) ctx = stage(ctx, recipe);
  return mergeGeometries(ctx.geometry); // BufferGeometryUtils
}
