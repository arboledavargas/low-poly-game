import { useMemo } from 'react'
import { createGridTexture } from '../../textures/gridTexture'

const FLOOR_SIZE = 10000
const CELL_SIZE = 5

// Piso plano con textura de grilla: suelo base de la escena. Las capas de la ciudad
// (asfalto, cuadras, lotes) se dibujan sobre él manteniendo su elevación relativa
// (drapeado suave del DEM: las calles suben/bajan unos metros), pero sin la montaña.
export function Floor() {
  const texture = useMemo(() => {
    const grid = createGridTexture()
    const repeats = FLOOR_SIZE / CELL_SIZE
    grid.repeat.set(repeats, repeats)
    return grid
  }, [])

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
      <meshStandardMaterial map={texture} transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}