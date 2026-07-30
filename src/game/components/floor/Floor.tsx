import { useMemo } from 'react'
import { createGridTexture } from '../../textures/gridTexture'

const FLOOR_SIZE = 10000
const CELL_SIZE = 5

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
      <meshStandardMaterial map={texture} />
    </mesh>
  )
}
