interface FloorBlock {
  width: number;
  depth: number;
  height: number;
  offsetX: number; // desfase horizontal respecto al piso de abajo
}

// context.ts
export interface BuildingContext {
  rng: () => number;              // rng maestro del edificio (para massing, columnGrid, etc.)
  massing: FloorBlock[];          // la pila de bloques generada por generateStackedMassing
}

export interface BuildingRecipe {
  id: string;
  floors: { min: number; max: number };
  footprint: { width: [number, number]; depth: [number, number] };
  facade: string;      // key al registro de fachadas
  roof: string;        // key al registro de techos
  materials: string[];
}
