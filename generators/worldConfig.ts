// mapConfig.ts — lo que editas a mano
const buildingPlacements = [
  { position: [120, 0, 340], kind: "house" },
  { position: [126, 0, 340], kind: "house" },
];

// en runtime
for (const p of buildingPlacements) {
  const recipe = generateHouseRecipe(p.position[0], p.position[2]);
  const mesh = buildHouseFacade(recipe);
  mesh.position.set(...p.position);
  scene.add(mesh);
}
