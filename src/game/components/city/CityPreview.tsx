// game/components/city/CityPreview.tsx
// Preview del pipeline de la ciudad: composición de las tres capas 3D del
// blackboard (calles, cuadras, lotes). Aquí SOLO se orquesta y se dispara el
// bootstrap de la ciudad (una sola vez, idempotente); cada capa es un componente
// independiente que consume solo su slice de estado.
// Todas las coordenadas vienen ya en metros locales (X/Z, origen del juego).

import { useEffect } from 'react'
import { bootstrapCity } from '../../../services/city/index.ts'
import { StreetLayer } from './StreetLayer.tsx'
import { BlockLayer } from './BlockLayer.tsx'
import { LotLayer } from './LotLayer.tsx'

export function CityPreview() {
  useEffect(() => {
    bootstrapCity()
  }, [])

  return (
    <group>
      <StreetLayer />
      <BlockLayer />
      <LotLayer />
    </group>
  )
}