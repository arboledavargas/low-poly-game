// game/components/city/StreetPainter.tsx
// Superficie de asfalto: dibuja cada segmento como una CINTA a lo largo de su
// centerline con ancho width/2 (drapeRibbon), drapeada sobre el relieve. No usamos el
// polígono del buffer ni unimos todo en una silueta gigante: el ear-clip de una tira
// larga y delgada produce triángulos degenerados (slivers) que al drapear se ven como
// paredes verticales tipo "cuneta"; la cinta sigue el eje y queda suave. En cruces
// los segmentos se solapan (gorra que pintará CrossingPainter); al compartir color y
// lift la superposición es invisible.
// La geometría se deriva SIEMPRE del blackboard, nunca se calcula aquí.

import { useMemo } from 'react'
import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { cityBlackboard } from '../../../services/city/index.ts'
import { STREET_LIFT } from './shapeUtils.ts'
import { drapeRibbon } from '../../../services/terrain/drape.ts'
import { useGameSurface } from './useGameSurface.ts'

const asphaltMaterial = (
  <meshStandardMaterial color="#666666" side={THREE.DoubleSide} roughness={0.9} />
)

export function StreetPainter() {
  const { streetSegments } = useSnapshot(cityBlackboard)
  const gameSurface = useGameSurface()

  // Drapeo por segmento: una bufferGeometry cinta por vía (sigue su centerline).
  const meshes = useMemo(() => {
    if (!gameSurface) return []
    const { surface: surf, baseY } = gameSurface
    return streetSegments
      .map((seg) => {
        const geo = drapeRibbon(seg.centerline, seg.width, surf, { baseY, lift: STREET_LIFT })
        if (geo.positions.length === 0) return null
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(geo.positions, 3))
        geometry.setIndex(new THREE.BufferAttribute(geo.index, 1))
        return geometry
      })
      .filter((g): g is THREE.BufferGeometry => g !== null)
  }, [streetSegments, gameSurface])

  return (
    <group>
      {meshes.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          {asphaltMaterial}
        </mesh>
      ))}
    </group>
  )
}