// game/components/boxel/meshToBufferGeometry.ts
// Puente Nº1: MeshData (celdas) → BufferGeometry (three, metros). Conversión
// mecánica: escala posiciones por BOXEL_STEP y vierte normales/colores/índices tal
// cual. Los colores van por vértice → material con vertexColors:true (ver BoxelMesh).

import * as THREE from 'three'
import type { MeshData } from '../../../services/boxel/types.ts'
import { BOXEL_STEP } from '../../../services/boxel/grid.ts'

// Convierte una malla de boxels ya mergeada a BufferGeometry lista para render.
export function meshToBufferGeometry(mesh: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()

  const positions = new Float32Array(mesh.positions.length)
  for (let i = 0; i < mesh.positions.length; i++) {
    positions[i] = mesh.positions[i] * BOXEL_STEP
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(mesh.normals), 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mesh.colors), 3))
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.indices), 1))
  geometry.computeBoundingSphere()

  return geometry
}