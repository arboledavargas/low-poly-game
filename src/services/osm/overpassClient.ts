// services/osm/overpassClient.ts
// Cliente HTTP para Overpass API. Fase B: el contorno es el rectángulo del bbox,
// pero igual consultamos las calles para validar el canal con la API.

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter'

// Tramo de vía crudo tal como lo devuelve Overpass ([out:json]).
export interface OverpassElement {
  type: 'way' | 'node' | 'relation'
  id: number
  tags?: Record<string, string>
  nodes?: number[] // ids de nodos, solo en "way"
  lat?: number
  lon?: number
  members?: unknown[]
  geometry?: Array<{ lat: number; lon: number }>
}

export interface OverpassResponse {
  elements: OverpassElement[]
}

function buildQuery(minLat: number, minLon: number, maxLat: number, maxLon: number): string {
  const bbox = `${minLat},${minLon},${maxLat},${maxLon}`
  return `[out:json][timeout:25];(way["highway"](${bbox}););out body;>;out skel qt;`
}

export async function fetchOverpass(bounds: {
  minLat: number
  minLon: number
  maxLat: number
  maxLon: number
}): Promise<OverpassResponse> {
  const query = buildQuery(bounds.minLat, bounds.minLon, bounds.maxLat, bounds.maxLon)

  const res = await fetch(`${OVERPASS_ENDPOINT}?data=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    throw new Error(`Overpass API respondió ${res.status}: ${res.statusText}`)
  }

  return (await res.json()) as OverpassResponse
}
