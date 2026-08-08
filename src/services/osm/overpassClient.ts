// services/osm/overpassClient.ts
// Cliente HTTP de bajo nivel contra Overpass API. Solo construcción de query y fetch;
// no conoce de coordenadas locales ni transformaciones.

import { CAR_HIGHWAYS } from './streetGraph.ts'

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter'

// Elemento crudo tal como llega de Overpass con [out:json].
export interface OverpassElement {
  type: 'way' | 'node' | 'relation'
  id: number
  tags?: Record<string, string>
  nodes?: number[] // ids de nodos, solo en "way"
  lat?: number
  lon?: number
}

export interface OverpassResponse {
  elements: OverpassElement[]
}

// Query: vías APTAS PARA AUTOS (highway) dentro del bbox. Excluimos peatonales/ciclo
// (footway, path, cycleway, pedestrian, etc.) porque no cierran cuadras.
// Los nodos de la red vial llegan de segunda pasada (cláusula ">") con sus lat/lon.
function buildQuery(minLat: number, minLon: number, maxLat: number, maxLon: number): string {
  const bbox = `${minLat},${minLon},${maxLat},${maxLon}`
  const carRegex = CAR_HIGHWAYS.join('|')
  return `[out:json][timeout:25];(way["highway"~"${carRegex}"](${bbox}););out body;>;out skel qt;`
}

// Header requerido por la política de Overpass API: identifican el agente. Sin un
// User-Agent propio, algunos endpoints responden 406 por parecer bots (browsers lo
// mandan implícitamente; Node/undici no).
const UA = 'gta-lowpoly-city/0.1 (dev; parcellation pipeline)'

export async function fetchOverpass(bounds: {
  minLat: number
  minLon: number
  maxLat: number
  maxLon: number
}): Promise<OverpassResponse> {
  const query = buildQuery(bounds.minLat, bounds.minLon, bounds.maxLat, bounds.maxLon)

  const res = await fetch(`${OVERPASS_ENDPOINT}?data=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
  })

  if (!res.ok) {
    throw new Error(`Overpass API respondió ${res.status}: ${res.statusText}`)
  }

  return (await res.json()) as OverpassResponse
}