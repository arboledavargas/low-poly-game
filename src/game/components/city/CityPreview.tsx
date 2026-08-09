// game/components/city/CityPreview.tsx
// Preview del pipeline de la ciudad: composición de las capas 3D del blackboard
// (cuadras, lotes). Aquí SOLO se orquesta y se dispara el bootstrap de la ciudad
// (una sola vez, idempotente); cada capa es un componente independiente que consume
// solo su slice de estado.
// NOTA: la capa de calles (StreetLayer) se eliminó: el StreetArchitect ahora publica
// segmentos topológicos y la superficie de asfalto la renderizará StreetPainter en
// su fase (unión de segmentos).
// Todas las coordenadas vienen ya en metros locales (X/Z, origen del juego).

import { useEffect } from 'react'
import { bootstrapCity } from '../../../services/city/index.ts'
import { BlockLayer } from './BlockLayer.tsx'
import { LotLayer } from './LotLayer.tsx'

export function CityPreview() {
  useEffect(() => {
    bootstrapCity()
  }, [])

  return (
    <group>
      <BlockLayer />
      <LotLayer />
    </group>
  )
}