// game/components/city/MassingLayer.tsx
// Capa de las casas voxelizadas. TODAS las casas del blackboard se voxelizan en UN
// solo Field boxel y se pintan con un único <BoxelMesh>: el mesher agrupa/mergea por
// material y el renderer escala por BOXEL_STEP. Cada casa se ancla al relieve con
// MASSING_LIFT (la base = esquina más baja del footprint). Consume el blackboard.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import { Field } from '../../../services/boxel/field.ts'
import { cityBlackboard } from '../../../services/city/index.ts'
import { useGameSurface } from './useGameSurface.ts'
import { voxelizeMassingInto } from './massingVoxelizer.ts'
import { BoxelMesh } from '../boxel/BoxelMesh.tsx'
import { MASSING_LIFT } from './shapeUtils.ts'

export function MassingLayer() {
  const { massings } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  const field = useMemo(() => {
    const f = new Field()
    if (!gameSurface) return f
    const { surface, baseY } = gameSurface
    for (const massing of massings) voxelizeMassingInto(f, massing, { surface, baseY, lift: MASSING_LIFT })
    return f
  }, [massings, gameSurface])

  return <BoxelMesh field={field} receiveShadow />
}
