// game/components/city/useGameSurface.ts
// Hook que expone el modelo de superficie del terreno (DEM) a las capas de la ciudad.
// Una sola instancia cargada (memoizada en surfaceModel); cada capa la pasa a
// drapePolygon/drapeLine para que sus geometrías sigan el relieve.
//
// baseY = heightAt(0,0): ancla el mundo para que el origen del juego (donde spawnea el
// jugador) quede en y≈0 y la montaña se eleve/descienda alrededor de ese punto.

import { useEffect, useState } from 'react'
import { loadGameSurface, type SurfaceModel } from '../../../services/terrain/surfaceModel.ts'

export interface GameSurface {
  surface: SurfaceModel
  baseY: number
}

export function useGameSurface(): GameSurface | null {
  const [gameSurface, setGameSurface] = useState<GameSurface | null>(null)

  useEffect(() => {
    let alive = true
    loadGameSurface().then((surface) => {
      if (!alive) return
      setGameSurface({ surface, baseY: surface.heightAt(0, 0) })
    })
    return () => {
      alive = false
    }
  }, [])

  return gameSurface
}