// game/materials/toonMaterial.ts
import * as THREE from 'three'

// Genera el gradient map una sola vez (no en cada render)
function createGradientMap(steps: number): THREE.DataTexture {
  const data = new Uint8Array(steps)
  for (let i = 0; i < steps; i++) {
    data[i] = Math.floor((i / (steps - 1)) * 255)
  }
  const texture = new THREE.DataTexture(data, steps, 1, THREE.RedFormat)
  texture.needsUpdate = true
  texture.minFilter = THREE.NearestFilter
  texture.magFilter = THREE.NearestFilter
  return texture
}

export const toonGradientMap = createGradientMap(4) // 4 = look bien "cartoon", probá 3-5

export function createToonMaterial(color: string) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradientMap,
  })
}
