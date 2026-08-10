// game/components/city/LotLayer.tsx
// Capa 3D de los lotes parcelados por HousingArchitect (amarillo translúcido),
// drapeada sobre el terreno, cada uno con su contorno negro que delimita la casa.
// El relleno usa ear-clipping del contorno (la parcela es chica; no hace falta el
// relleno interior del DEM). Consume el blackboard.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { LOT_LIFT, LOT_OUTLINE_LIFT } from './shapeUtils.ts'
import { drapePolygonAt } from './shapeUtils.ts'
import { drapeLine } from '../../../services/terrain/drape.ts'
import { useGameSurface } from './useGameSurface.ts'

const lotMaterial = (
  <meshStandardMaterial color="#ffcc33" transparent opacity={0.55} side={THREE.DoubleSide} roughness={1} />
)

const outlineMaterial = <lineBasicMaterial color="#000000" />

export function LotLayer() {
  const { lots } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  const lots3d = useMemo(() => {
    if (!gameSurface) return []
    const { surface: surf, baseY } = gameSurface
    return lots
      .map((lot) => {
        const geo = drapePolygonAt(lot.polygon, surf, baseY, LOT_LIFT)
        if (geo.positions.length === 0) return null
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(geo.positions, 3))
        geometry.setIndex(new THREE.BufferAttribute(geo.index, 1))
        const outline = drapeLine(lot.polygon, surf, { baseY, lift: LOT_OUTLINE_LIFT })
        return { lotId: lot.lotId, geometry, outline }
      })
      .filter((l): l is { lotId: string; geometry: THREE.BufferGeometry; outline: THREE.Vector3[] } => l !== null)
  }, [lots, gameSurface])

  return (
    <group>
      {lots3d.map((lot) => (
        <group key={lot.lotId}>
          <mesh geometry={lot.geometry} receiveShadow>
            {lotMaterial}
          </mesh>
          <lineLoop>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[Float32Array.from(lot.outline.flatMap((v) => [v.x, v.y, v.z])), 3]}
              />
            </bufferGeometry>
            {outlineMaterial}
          </lineLoop>
        </group>
      ))}
    </group>
  )
}