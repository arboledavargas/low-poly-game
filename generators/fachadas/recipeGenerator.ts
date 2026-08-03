// recipeGenerator.ts
import { createRng, pick } from "./seededRandom";
import { HouseRecipe, DoorType, WindowType, FacadeColor } from "./types";

const doorOptions: DoorType[] = ["center", "side-left", "side-right", "garage"];
const windowOptions: WindowType[] = ["two", "small-opposite", "large-opposite", "none"];
const colorOptions: FacadeColor[] = ["cemento", "ladrillo", "amarillo", "azul", "rojo"];

export function generateHouseRecipe(x: number, z: number): HouseRecipe {
  const rng = createRng(x, z);

  return {
    doorType: pick(rng, doorOptions),
    windowType: pick(rng, windowOptions),
    color: pick(rng, colorOptions),
    wallWidth: 5 + rng() * 3,   // entre 5 y 8
    wallHeight: 2.6 + rng() * 0.8, // entre 2.6 y 3.4
  };
}
