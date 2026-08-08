// services/osm/rawExtractor.ts
// FASE 1 — Extracción cruda.
// Descarga vías (highway) de Overpass para un bbox y las normaliza a RawOsmData
// (nodos y ways crudos en lat/lon). Es la única clase que toca la red.

import { fetchOverpass, type OverpassElement } from './overpassClient.ts'
import type { OSMBounds, RawNode, RawOsmData, RawWay } from './types.ts'

export class RawExtractor {
  private readonly bounds: OSMBounds

  constructor(bounds: OSMBounds) {
    this.bounds = bounds
  }

  async extract(): Promise<RawOsmData> {
    const res = await fetchOverpass(this.bounds)
    const { nodes, ways } = this.normalize(res.elements)
    return { bounds: this.bounds, nodes, ways }
  }

  // Separa los elementos en nodos y ways, descartando relaciones.
  private normalize(elements: OverpassElement[]): { nodes: RawNode[]; ways: RawWay[] } {
    const nodes: RawNode[] = []
    const ways: RawWay[] = []

    for (const el of elements) {
      if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
        nodes.push({ id: el.id, lat: el.lat, lon: el.lon })
      } else if (el.type === 'way' && el.nodes) {
        ways.push({ id: el.id, tags: el.tags ?? {}, nodeIds: el.nodes })
      }
    }

    return { nodes, ways }
  }
}