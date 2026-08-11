// game/components/boxel/BoxelMesh.tsx
// Renderer de un Field boxel: meshea (merge coplanar) a MeshData y lo expone como
// BufferGeometry escalada a metros. Material con vertexColors porque los colores de
// la malla ya traen el color por material. Debounce de memo por referencia del Field.

import { useMemo } from 'react'
import * as THREE from 'three'
import type { Field } from '../../../services/boxel/field.ts'
import { buildMesh } from '../../../services/boxel/mesher.ts'
import { meshToBufferGeometry } from './meshToBufferGeometry.ts'

const boxelMaterial = (
  <meshStandardMaterial vertexColors roughness={0.85} metalness={0.05} side={THREE.FrontSide} />
)

export function BoxelMesh({ field, receiveShadow = false }: { field: Field; receiveShadow?: boolean }) {
  const geometry = useMemo(() => {
    if (field.size === 0) return null
    return meshToBufferGeometry(buildMesh(field))
  }, [field])

  if (geometry === null) return null

  return (
    <mesh geometry={geometry} receiveShadow={receiveShadow}>
      {boxelMaterial}
    </mesh>
  )
}