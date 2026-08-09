// services/city/streetArchitect.ts
// CONSUMIDOR del grafo de calles. Convierte el grafo (fase 2: líneas de grosor
// cero) en segmentos topológicos por arista (StreetSegmenter): cada calle conserva
// su identidad (id, nodos, highway, ancho, eje) y su geometría "engordada". Los
// publica en el blackboard ('streetSegments') y anuncia 'streets:generated'.
//
// La superficie continua de asfalto (unión de segmentos) NO la calcula este
// arquitecto: la derivará StreetPainter en su fase.
//
// Reactivo: no se le llama directo, escucha 'graph:updated'. Solo lee
// cityBlackboard.rawGraph (fuente de verdad); nunca toca OSM ni al productor.

import { cityBus } from '../events/bus.ts'
import { StreetSegmenter } from '../geometry/streetSegmenter.ts'
import { cityBlackboard, clearStreetSegments, registerStreetSegments } from './blackboard.ts'

export class StreetArchitect {
  constructor() {
    cityBus.on('graph:updated', () => this.buildSegments())
  }

  private buildSegments(): void {
    const graph = cityBlackboard.rawGraph
    if (!graph) return

    // Regeneración total por evento: los segmentos se derivan del grafo actual, así
    // una re-emisión de 'graph:updated' nunca acumula tramos duplicados.
    clearStreetSegments()
    const segments = new StreetSegmenter().segment(graph)
    registerStreetSegments(segments)

    cityBus.emit('streets:generated', { streetCount: segments.length })
  }
}