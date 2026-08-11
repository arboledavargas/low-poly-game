// services/boxel/assets/registry.ts
// Registro de voxel assets: kinds semánticos ('door', 'window', mañana 'railing',
// 'cornice', 'stair'...) → regla generativa. El voxelizer NO conoce los assets; solo
// pide getAsset(el.kind) y estampa lo que le devuelve. Así un elemento nuevo se agrega
// registrando su regla, sin tocar el voxelizer ni las recipes.

import type { AssetGenerator } from './types.ts'
import { makeDoor } from './door.ts'
import { makeWindow } from './window.ts'

const assets = new Map<string, AssetGenerator>()

export function registerAsset(kind: string, generator: AssetGenerator): void {
  assets.set(kind, generator)
}

export function getAsset(kind: string): AssetGenerator | undefined {
  return assets.get(kind)
}

registerAsset('door', makeDoor)
registerAsset('window', makeWindow)
