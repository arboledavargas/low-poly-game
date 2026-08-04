// game/components/floor/TerrainFloor.tsx
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { colorForHeight } from './terrainColorRamp'
import { loadTerrainHeightfield } from './terrainHeightfield'
import {
  TERRAIN_WIDTH_M,
  TERRAIN_DEPTH_M,
  TERRAIN_WIDTH_SEGMENTS,
  TERRAIN_DEPTH_SEGMENTS,
  TERRAIN_RELIEF_M,
} from './terrainConfig'

export function TerrainFloor() {
  const [geometry, setGeometry] = useState<THREE.PlaneGeometry | null>(null)

  useEffect(() => {
    let cancelled = false

    loadTerrainHeightfield().then(({ heights }) => {
      if (cancelled) return

      const geo = new THREE.PlaneGeometry(
        TERRAIN_WIDTH_M,
        TERRAIN_DEPTH_M,
        TERRAIN_WIDTH_SEGMENTS,
        TERRAIN_DEPTH_SEGMENTS
      )

      const position = geo.attributes.position as THREE.BufferAttribute
      const colors = new Float32Array(position.count * 3)
      const color = new THREE.Color()

      for (let i = 0; i < position.count; i++) {
        const t = heights[i]
        // PlaneGeometry está en el plano XY antes de rotarla — su eje Z local
        // termina siendo la altura una vez rotada -90° en X para acostarla
        position.setZ(i, t * TERRAIN_RELIEF_M)

        colorForHeight(t, color)
        colors[i * 3] = color.r
        colors[i * 3 + 1] = color.g
        colors[i * 3 + 2] = color.b
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.computeVertexNormals()

      setGeometry(geo)
    })

    return () => {
      cancelled = true
    }
  }, [])

  if (!geometry) return null

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors />
    </mesh>
  )
}
