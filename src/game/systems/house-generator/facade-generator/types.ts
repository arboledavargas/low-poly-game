// types.ts
export type DoorType = "center" | "side-left" | "side-right" | "garage";
export type WindowType = "two" | "small-opposite" | "large-opposite" | "none";
export type FacadeMaterial = "cemento" | "ladrillo" | "amarillo" | "azul" | "rojo";

export interface FloorRecipe {
  doorType: DoorType;
  windowType: WindowType;
  material: FacadeMaterial;
}

// Un rectángulo dentro de la pared (posición X, ancho, alto, altura desde el piso)
export interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Un tramo libre de la pared (solo eje X)
export interface Interval {
  start: number;
  end: number;
}





export interface FloorContext {
  floorIndex: number;    // 0 = planta baja
  totalFloors: number;
  isGroundFloor: boolean;
  isTopFloor: boolean;
  block: FloorBlock;     // ancho/profundidad/alto/offset de ESTE piso específico (viene de massing[floorIndex])
  rng: () => number;     // sub-seed propio de este piso (buildFloorRng(x, z, floorIndex))
}
