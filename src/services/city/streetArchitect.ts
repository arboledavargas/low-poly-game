// services/city/streetArchitect.ts
// CONSUMIDOR del grafo de calles. Convierte el grafo (fase 2: líneas de grosor
// cero) en polígonos de calle con volumen (fase 3: StreetGeometrizer) y los publica
// en el blackboard ('streets'). Avisa cuando termina con 'streets:generated', la
// señal que el futuro generador de calles 3D escuchará.
//
// Reactivo: no se le llama directo, escucha 'graph:updated'. Solo lee
// cityBlackboard.rawGraph (fuente de verdad); nunca toca OSM ni al productor.

import { cityBus } from '../events/bus.ts'
import { StreetGeometrizer } from '../geometry/streetGeometrizer.ts'
import { cityBlackboard, clearStreets, registerStreets } from './blackboard.ts'

export class StreetArchitect {
  constructor() {
    cityBus.on('graph:updated', () => this.buildStreets())
  }

  private buildStreets(): void {
    const graph = cityBlackboard.rawGraph
    if (!graph) return

    // Regeneración total por evento: los polígonos se derivan del grafo actual, así
    // una re-emisión de 'graph:updated' nunca acumula calles duplicadas.
    clearStreets()
    const polygons = new StreetGeometrizer().geometrize(graph)
    registerStreets(polygons.map((street) => street.points))

    cityBus.emit('streets:generated', { streetCount: polygons.length })
  }
}