// materialRegistry.ts
import type { FacadeMaterial } from "./types";
import * as THREE from "three";

interface MaterialSpec {
  color: string;
  roughness: number;
  metalness: number;
}

export const facadeMaterials: Record<FacadeMaterial, MaterialSpec> = {
  cemento: { color: "#b7b6ae", roughness: 0.95, metalness: 0.0 },
  ladrillo: { color: "#a8543e", roughness: 0.85, metalness: 0.0 },
  amarillo: { color: "#e8c547", roughness: 0.7, metalness: 0.0 },
  azul: { color: "#3d6b9e", roughness: 0.7, metalness: 0.0 },
  rojo: { color: "#b03a2e", roughness: 0.7, metalness: 0.0 },
};

export function resolveMaterial(type: FacadeMaterial): THREE.MeshStandardMaterial {
  const spec = facadeMaterials[type];
  return new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: spec.roughness,
    metalness: spec.metalness,
  });
}
