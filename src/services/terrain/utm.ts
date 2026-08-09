// services/terrain/utm.ts
// Conversión entre WGS84 (lat/lon) y UTM, zona 18N (EPSG:32618) — la proyección del
// DEM de ALOS_PALSAR de Medellín. Método Transverse Mercator (serie de Krüger),
// suficientemente preciso (<cm) para el área de una ciudad.
// OJO: el juego usa su propio sistema local (X/Z) con makeGeoTransformer; estas
// funciones son el puente UNICAMENTE para georreferenciar el DEM. Las coordenadas
// juego se obtienen con toLocal() después de pasar por lat/lon.

const a = 6378137.0 // semieje mayor WGS84
const f = 1 / 298.257223563 // achatamiento
const e2 = f * (2 - f) // primera excentricidad al cuadrado
const k0 = 0.9996 // factor de escala en el meridiano central
const e0 = 500000 // falsa este (zona 18N, hemisferio norte)

const DEG = Math.PI / 180

// Meridiano central de la zona 18: 6*18 - 183 = -75
const lon0 = -75 * DEG

function sinCosTan(lat: number) {
  return { sin: Math.sin(lat), cos: Math.cos(lat), tan: Math.tan(lat) }
}

// lat/lon en RADIANES → coordenadas UTM (este, norte) en metros.
export function toUtm(latRad: number, lonRad: number): { easting: number; northing: number } {
  const dl = lonRad - lon0
  const { sin, cos, tan } = sinCosTan(latRad)
  const N = a / Math.sqrt(1 - e2 * sin * sin) // radio de curvatura prime-vertical
  const T = tan * tan
  const C = (e2 / (1 - e2)) * cos * cos
  const A = cos * dl

  const M = a * ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * latRad
    - ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) * Math.sin(2 * latRad)
    + ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) * Math.sin(4 * latRad)
    - ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * latRad))

  const easting = k0 * N * (A + (1 - T + C) * (A ** 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * (e2 / (1 - e2))) * (A ** 5) / 120) + e0
  const northing = k0 * (M + N * tan * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * (A ** 4) / 24 + (61 - 58 * T + T * T + 600 * C - 330 * (e2 / (1 - e2))) * (A ** 6) / 720))

  return { easting, northing }
}

// UTM (este, norte) en metros → lat/lon en RADIANES (zona 18N).
export function fromUtm(easting: number, northing: number): { lat: number; lon: number } {
  const x = easting - e0
  const ep2 = e2 / (1 - e2)

  const M = northing / k0
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2))

  // Latitud "pie" (footpoint) por aproximación de la meridiana
  let lat = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256))
  lat += (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * lat)
  lat += (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * lat)
  lat += (151 * e1 ** 3 / 96) * Math.sin(6 * lat)
  lat += (1097 * e1 ** 4 / 512) * Math.sin(8 * lat)

  const { sin, cos, tan } = sinCosTan(lat)
  const C1 = ep2 * cos * cos
  const T1 = tan * tan
  const N1 = a / Math.sqrt(1 - e2 * sin * sin)
  const R1 = (a * (1 - e2)) / (1 - e2 * sin * sin) ** 1.5
  const D = x / (N1 * k0)

  const latOut = lat - (N1 * tan / R1) * (D * D / 2
    - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720)

  const lonOut = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / cos + lon0

  return { lat: latOut, lon: lonOut }
}

// Conversiones en GRADOS → las que consumen los servicios de coordenadas del juego.
export function toUtmDeg(latDeg: number, lonDeg: number) {
  return toUtm(latDeg * DEG, lonDeg * DEG)
}

export function fromUtmDeg(easting: number, northing: number) {
  const r = fromUtm(easting, northing)
  return { lat: r.lat / DEG, lon: r.lon / DEG }
}