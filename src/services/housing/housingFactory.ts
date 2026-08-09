// services/housing/housingFactory.ts
// Fábrica de alto nivel: dado el polígono de una manzana (en metros, ya
// proyectado por el pipeline de OSM) produce el conjunto de hogares construido.
// Es el ÚNICO punto de entrada del servicio y el lugar natural para conectar el
// motor de viviendas con las manzanas del pipeline de OpenStreetMap.

import { NeighborGrowth } from './neighborGrowth.ts'
import type { ConstraintSet } from './rules.ts'
import type { House, HousingBlockMetadata, HousingBlockOptions, HousingBlockResult, Polygon } from './types.ts'

export function buildHousingBlock(
  polygon: Polygon,
  options: HousingBlockOptions,
  policy?: Partial<ConstraintSet>,
): HousingBlockResult {
  const engine = new NeighborGrowth(policy)
  const houses: House[] = engine.generate(polygon, options)

  const metadata: HousingBlockMetadata = {
    actualCount: houses.length,
    avgArea: houses.length ? houses.reduce((sum, h) => sum + h.area, 0) / houses.length : 0,
    realCoverage: houses.reduce((sum, h) => sum + h.area, 0),
  }

  return { houses, metadata }
}