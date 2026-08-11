// game/components/city/MassingLayer.tsx
// Capa de las casas voxelizadas. Cada casa se voxeliza en SU PROPIO marco local
// (u/v del OBB del lote) en un Field aparte y se pinta con su <BoxelMesh>, envuelta
// en un <group> que la coloca en el mundo (position = origen del frame, rotation.y =
// −theta). Así las paredes quedan rectas aunque el lote esté rotado: voxelizar todos
// los lotes rotados en UNA rejilla global produciría "sierras" en cada muro. El
// costo es una malla por casa (aceptable hoy; mañana se puede fusionar).
//
// Cada casa se ancla al relieve con MASSING_LIFT (la base = esquina más baja del
// footprint). Consume el blackboard.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import { Field } from '../../../services/boxel/field.ts'
import type { HouseFrame } from '../../../services/geometry/types.ts'
import { cityBlackboard } from '../../../services/city/index.ts'
import { useGameSurface } from './useGameSurface.ts'
import { voxelizeMassingInto } from './massingVoxelizer.ts'
import { BoxelMesh } from '../boxel/BoxelMesh.tsx'
import { MASSING_LIFT } from './shapeUtils.ts'

interface VoxelizedHouse {
  key: string
  frame: HouseFrame
  field: Field
}

export function MassingLayer() {
  const { massings } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  const houses = useMemo<VoxelizedHouse[]>(() => {
    if (!gameSurface) return []
    const { surface, baseY } = gameSurface
    const list: VoxelizedHouse[] = []
    for (const massing of massings) {
      const frame = massing.frame
      if (!frame || massing.floors.length === 0) continue
      const field = new Field()
      voxelizeMassingInto(field, massing, { surface, baseY, lift: MASSING_LIFT })
      if (field.size === 0) continue
      list.push({ key: massing.massingId, frame, field })
    }
    return list
  }, [massings, gameSurface])

  return (
    <group>
      {houses.map((h) => (
        <group
          key={h.key}
          position={[h.frame.originX, 0, h.frame.originZ]}
          rotation={[0, -h.frame.theta, 0]}
        >
          <BoxelMesh field={h.field} receiveShadow />
        </group>
      ))}
    </group>
  )
}
