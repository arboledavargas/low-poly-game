// houseBuilder.ts
import * as THREE from "three";
import { HouseRecipe } from "./types";
import { resolveDoor } from "./doorRegistry";
import { getFreeIntervals } from "./intervals";
import { resolveWindows } from "./windowRegistry";
import { resolveMaterial } from "./materialRegistry";

export function buildHouseFacade(recipe: HouseRecipe): THREE.Group {
  const group = new THREE.Group();
  const material = resolveMaterial(recipe.color);

  // 1. pared base
  const wallGeo = new THREE.BoxGeometry(recipe.wallWidth, recipe.wallHeight, 0.2);
  const wall = new THREE.Mesh(wallGeo, material);
  wall.position.set(recipe.wallWidth / 2, recipe.wallHeight / 2, 0);
  group.add(wall);

  // 2. puerta (por ahora, mesh oscuro superpuesto; luego puedes hacer hueco real con CSG)
  const door = resolveDoor(recipe.doorType, recipe.wallWidth);
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(door.width, door.height, 0.05),
    new THREE.MeshStandardMaterial({ color: "#3b2b21" })
  );
  doorMesh.position.set(door.x + door.width / 2, door.height / 2, 0.13);
  group.add(doorMesh);

  // 3. ventanas: se calculan a partir del espacio libre que dejó la puerta
  const free = getFreeIntervals(recipe.wallWidth, [{ start: door.x, end: door.x + door.width }]);
  const windows = resolveWindows(recipe.windowType, free);

  const windowMat = new THREE.MeshStandardMaterial({ color: "#bfe3f0", metalness: 0.3, roughness: 0.1 });
  for (const w of windows) {
    const winMesh = new THREE.Mesh(new THREE.BoxGeometry(w.width, w.height, 0.05), windowMat);
    winMesh.position.set(w.x + w.width / 2, w.y + w.height / 2, 0.13);
    group.add(winMesh);
  }

  return group;
}
