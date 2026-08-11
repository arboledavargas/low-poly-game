// game/components/city/CityPreview.tsx
// Preview del pipeline de la ciudad: composición de las capas 3D del blackboard
// (asfalto, cuadras, lotes, red vial). Aquí SOLO se orquesta y se dispara el bootstrap
// de la ciudad (una sola vez, idempotente); cada capa es un componente independiente
// que consume solo su slice de estado.
// El StreetPainter deriva la superficie continua de asfalto (unión de los segmentos
// que publica StreetArchitect) y StreetLineLayer pinta los ejes como líneas para
// inspeccionar la topología en la vista de planta.
// Todas las coordenadas vienen ya en metros locales (X/Z, origen del juego).

import { useEffect } from 'react'
import { bootstrapCity } from '../../../services/city/index.ts'
import { BlockLayer } from './BlockLayer.tsx'
import { LotLayer } from './LotLayer.tsx'
import { MassingLayer } from './MassingLayer.tsx'
import { StreetLineLayer } from './StreetLineLayer.tsx'
import { StreetPainter } from './StreetPainter.tsx'

export function CityPreview() {
  useEffect(() => {
    bootstrapCity()
  }, [])

  return (
    <group>
      <StreetPainter />
      <BlockLayer />
      <LotLayer />
      <MassingLayer />
      <StreetLineLayer />
    </group>
  )
}