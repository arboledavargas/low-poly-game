// game/components/city/BlockLayer.tsx
// Capa 3D de las cuadras construibles (verde), drapeada sobre la montaña. Cada cuadra
// se rellena con la rejilla DEM interior (ConformingDelaunay) para que siga lomas y
// cañadas en vez de ser una tapa plana. Consume el blackboard (fuente de verdad).

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { BLOCK_LIFT } from './shapeUtils.ts'
import { drapePolygonAt } from './shapeUtils.ts'
import { useGameSurface } from './useGameSurface.ts'

const blockMaterial = <meshStandardMaterial color="#00cc66" side={THREE.DoubleSide} roughness={1} />

export function BlockLayer() {
  const { blocks } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  const meshes = useMemo(() => {
    if (!gameSurface) return []
    const { surface: surf, baseY } = gameSurface
    return blocks
      .map((block) => {
        const geo = drapePolygonAt(block.polygon, surf, baseY, BLOCK_LIFT, true)
        if (geo.positions.length === 0) return null
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(geo.positions, 3))
        geometry.setIndex(new THREE.BufferAttribute(geo.index, 1))
        geometry.computeVertexNormals()
        return geometry
      })
      .filter((g): g is THREE.BufferGeometry => g !== null)
  }, [blocks, gameSurface])

  return (
    <group>
      {meshes.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          {blockMaterial}
        </mesh>
      ))}
    </group>
  )
}