// facades.ts
const facadeGenerators: Record<string, (ctx: BuildingContext, recipe: BuildingRecipe) => void> = {
  "grid-windows": generateGridFacade,
  "colonial-balcony": generateColonialFacade,
  "glass-curtain": generateGlassCurtainFacade,
};

function generateFacade(ctx: BuildingContext, recipe: BuildingRecipe) {
  const fn = facadeGenerators[recipe.facade] ?? facadeGenerators["grid-windows"];
  fn(ctx, recipe);
  return ctx;
}
