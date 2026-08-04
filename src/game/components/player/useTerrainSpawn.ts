// game/components/player/useTerrainSpawn.ts
import { useEffect, useState } from 'react'
import { loadTerrainHeightfield, getRandomPointOnTerrain } from '../floor/terrainHeightfield'
import { playerState } from '../../store/playerState'

// Ubica al jugador en un punto aleatorio del mapa, a la altura real del terreno en
// ese punto — antes de esto playerState.position arrancaba en (0,0,0), lo que lo
// dejaba flotando o hundido según la elevación del terreno en el centro del mapa.
export function useTerrainSpawn() {
  const [spawned, setSpawned] = useState(false)

  useEffect(() => {
    let cancelled = false

    loadTerrainHeightfield().then((field) => {
      if (cancelled) return
      const { x, y, z } = getRandomPointOnTerrain(field)
      playerState.position.set(x, y, z)
      setSpawned(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  return spawned
}
