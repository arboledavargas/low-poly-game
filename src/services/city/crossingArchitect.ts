// services/city/crossingArchitect.ts
// CONSUMIDOR de los segmentos de calle. Deriva los CRUCES —un nodo del grafo donde
// ≥2 tramos convergen con giro real— (CrossingExtracter), los publica en el
// blackboard y emite 'crossing:generated' por CADA cruce. Así un pintor de cruces
// (CrossingPainter) actúa por entidad con reglas locales, sin mesh global de ciudad.
//
// Reactivo: escucha 'streets:generated' (necesita los segmentos listos). Solo lee
// cityBlackboard.streetSegments (fuente de verdad); nunca toca OSM ni al productor.

import { cityBus } from '../events/bus.ts'
import { CrossingExtracter } from '../geometry/crossingExtracter.ts'
import { cityBlackboard, clearCrossings, registerCrossings } from './blackboard.ts'
import type { CrossingBoardEntry } from './blackboard.ts'

export class CrossingArchitect {
  constructor() {
    cityBus.on('streets:generated', () => this.buildCrossings())
  }

  private buildCrossings(): void {
    const segments = cityBlackboard.streetSegments
    if (segments.length === 0) return

    // Regeneración total por evento: los cruces se derivan de los segmentos actuales.
    clearCrossings()
    const crossings = new CrossingExtracter().extract(segments)

    const entries: CrossingBoardEntry[] = crossings.map((crossing) => ({
      crossingId: `c:${crossing.nodeId}`,
      nodeId: crossing.nodeId,
      center: crossing.center,
      legIds: crossing.legIds,
      polygon: crossing.polygon,
    }))

    registerCrossings(entries)
    for (const entry of entries) {
      cityBus.emit('crossing:generated', { crossingId: entry.crossingId })
    }
  }
}