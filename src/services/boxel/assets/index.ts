// services/boxel/assets/index.ts
// API pública de los voxel assets. Los consumidores (voxelizer, tests) importan solo
// desde aquí: no conocen el registry interno ni las reglas particulares.

export { registerAsset, getAsset } from './registry.ts'
export { makeDoor } from './door.ts'
export { makeWindow } from './window.ts'
export type { Stamp, AssetOptions, AssetGenerator } from './types.ts'
