import * as THREE from 'three'
import { resolveMaterial } from './materialsRegistry'
import type { FloorRecipe, Interval, FloorContext, BuildingContext } from './types'
import { resolveDoor } from './doorRegistry';
import { resolveWindows } from './windowRegistry';
import { columnsToIntervals } from './intervals';

const doorMaterial = new THREE.MeshStandardMaterial({ color: "#3b2b21" });
const windowMaterial = new THREE.MeshStandardMaterial({
  color: "#bfe3f0",
  metalness: 0.3,
  roughness: 0.1,
});

export function buildFloorFacade(
  building: BuildingContext,
  floor: FloorContext,
  recipe: FloorRecipe
): THREE.Group {
  const group = new THREE.Group();
  const wallWidth = floor.block.width;
  const wallHeight = floor.block.height;

  // 1. Material de la pared — resuelve color solo si el material admite pintura
  const material = resolveMaterial(recipe.material);

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(wallWidth, wallHeight, 0.2),
    material
  );

  wall.position.set(wallWidth / 2, wallHeight / 2, 0);
  group.add(wall);

  // 2. Puerta — solo si este piso tiene (normalmente solo planta baja)
  let occupied: Interval[] = [];
  if (recipe.doorType) {
    const door = resolveDoor(recipe.doorType, wallWidth);
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(door.width, door.height, 0.05),
      doorMaterial
    );

    doorMesh.position.set(door.x + door.width / 2, door.height / 2, 0.13);
    group.add(doorMesh);
    occupied.push({ start: door.x, end: door.x + door.width });

  }

  // 3. Ventanas — se posicionan sobre la grilla de columnas del EDIFICIO,
  //    no sobre espacio libre calculado piso a piso, para que queden
  //    alineadas verticalmente entre los distintos pisos.
  // A. Convertimos toda la grilla a intervalos estructurales (los vanos del edificio)
  const allBays = columnsToIntervals(building.columnGrid, wallWidth);

  // B. Descartamos los vanos que se solapen con algo ocupado (ej. la puerta)
  const free = allBays.filter((bay) => {
    // Un vano es válido si NO choca con ningún segmento ocupado
    return !occupied.some((seg) =>
      bay.end > seg.start - 0.3 && bay.start < seg.end + 0.3
    );
  });

  // C. Resolvemos las ventanas usando solo los vanos sobrevivientes
  const windows = resolveWindows(recipe.windowType, free);

  for (const w of windows) {
    const winMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.width, w.height, 0.05),
      windowMaterial
    );
    winMesh.position.set(w.x + w.width / 2, w.y + w.height / 2, 0.13);
    group.add(winMesh);
  }

  return group;
}
