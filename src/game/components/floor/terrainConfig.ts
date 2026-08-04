// game/components/floor/terrainConfig.ts
import heightmapUrl from '../../../assets/heightmaps/AP_07995_FBD_F0110_RT1.dem.png'

// Extent completo del DEM original (CRS proyectado, en metros): [minX, minY, maxX, maxY]
const FULL_EXTENT_ORIG = {
  minX: 409269.6875,
  minY: 670986.75,
  maxX: 491207.1875,
  maxY: 742336.75,
}

// Mismo extent completo en lat/lon (WGS84): [minLon, minLat, maxLon, maxLat]
const FULL_EXTENT_LATLON = {
  minLon: -75.81990903694191,
  minLat: 6.069779025092567,
  maxLon: -75.07956106339225,
  maxLat: 6.715838970779074,
}

// Recorte para reducir el mapa jugable: el cuarto inferior-izquierdo de la imagen
// (mitad oeste + mitad sur). La fila 0 de la imagen es el borde norte (maxY/maxLat), así
// que "inferior" en la imagen es la mitad SUR en coordenadas geográficas.
const QUARTER_X_FRACTION = { start: 0, end: 0.5 } // izquierda = mitad oeste
const QUARTER_Y_FRACTION = { start: 0.5, end: 1 } // inferior = mitad sur

// De ese cuarto, nos quedamos solo con el centro, recortando un margen del 20% de
// cada lado (el resultado cubre el 60% central de ese cuarto en cada eje).
const CENTER_MARGIN = 0.2

const CENTER_X_FRACTION = {
  start: QUARTER_X_FRACTION.start + (QUARTER_X_FRACTION.end - QUARTER_X_FRACTION.start) * CENTER_MARGIN,
  end: QUARTER_X_FRACTION.end - (QUARTER_X_FRACTION.end - QUARTER_X_FRACTION.start) * CENTER_MARGIN,
}
const CENTER_Y_FRACTION = {
  start: QUARTER_Y_FRACTION.start + (QUARTER_Y_FRACTION.end - QUARTER_Y_FRACTION.start) * CENTER_MARGIN,
  end: QUARTER_Y_FRACTION.end - (QUARTER_Y_FRACTION.end - QUARTER_Y_FRACTION.start) * CENTER_MARGIN,
}

// Reducimos el mapa a la mitad de su tamaño actual: recortamos otro 25% de margen de
// cada lado sobre el recorte anterior (25% + 25% = mitad del ancho/alto que había).
const HALVE_MARGIN = 0.25

const HALVED_X_FRACTION = {
  start: CENTER_X_FRACTION.start + (CENTER_X_FRACTION.end - CENTER_X_FRACTION.start) * HALVE_MARGIN,
  end: CENTER_X_FRACTION.end - (CENTER_X_FRACTION.end - CENTER_X_FRACTION.start) * HALVE_MARGIN,
}
const HALVED_Y_FRACTION = {
  start: CENTER_Y_FRACTION.start + (CENTER_Y_FRACTION.end - CENTER_Y_FRACTION.start) * HALVE_MARGIN,
  end: CENTER_Y_FRACTION.end - (CENTER_Y_FRACTION.end - CENTER_Y_FRACTION.start) * HALVE_MARGIN,
}

// Otra mitad más sobre el recorte anterior
const HALVED_AGAIN_X_FRACTION = {
  start: HALVED_X_FRACTION.start + (HALVED_X_FRACTION.end - HALVED_X_FRACTION.start) * HALVE_MARGIN,
  end: HALVED_X_FRACTION.end - (HALVED_X_FRACTION.end - HALVED_X_FRACTION.start) * HALVE_MARGIN,
}
const HALVED_AGAIN_Y_FRACTION = {
  start: HALVED_Y_FRACTION.start + (HALVED_Y_FRACTION.end - HALVED_Y_FRACTION.start) * HALVE_MARGIN,
  end: HALVED_Y_FRACTION.end - (HALVED_Y_FRACTION.end - HALVED_Y_FRACTION.start) * HALVE_MARGIN,
}

// Y una tercera mitad más
const CROP_X_FRACTION = {
  start: HALVED_AGAIN_X_FRACTION.start + (HALVED_AGAIN_X_FRACTION.end - HALVED_AGAIN_X_FRACTION.start) * HALVE_MARGIN,
  end: HALVED_AGAIN_X_FRACTION.end - (HALVED_AGAIN_X_FRACTION.end - HALVED_AGAIN_X_FRACTION.start) * HALVE_MARGIN,
}
const CROP_Y_FRACTION = {
  start: HALVED_AGAIN_Y_FRACTION.start + (HALVED_AGAIN_Y_FRACTION.end - HALVED_AGAIN_Y_FRACTION.start) * HALVE_MARGIN,
  end: HALVED_AGAIN_Y_FRACTION.end - (HALVED_AGAIN_Y_FRACTION.end - HALVED_AGAIN_Y_FRACTION.start) * HALVE_MARGIN,
}

export const TERRAIN_SOURCE_CROP = {
  xStart: CROP_X_FRACTION.start,
  xEnd: CROP_X_FRACTION.end,
  yStart: CROP_Y_FRACTION.start,
  yEnd: CROP_Y_FRACTION.end,
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

// Extent recortado (lo que realmente representa el terreno en la escena)
export const TERRAIN_EXTENT_ORIG = {
  minX: lerp(FULL_EXTENT_ORIG.minX, FULL_EXTENT_ORIG.maxX, CROP_X_FRACTION.start),
  maxX: lerp(FULL_EXTENT_ORIG.minX, FULL_EXTENT_ORIG.maxX, CROP_X_FRACTION.end),
  minY: lerp(FULL_EXTENT_ORIG.minY, FULL_EXTENT_ORIG.maxY, 1 - CROP_Y_FRACTION.end),
  maxY: lerp(FULL_EXTENT_ORIG.minY, FULL_EXTENT_ORIG.maxY, 1 - CROP_Y_FRACTION.start),
} as const

export const TERRAIN_EXTENT_LATLON = {
  minLon: lerp(FULL_EXTENT_LATLON.minLon, FULL_EXTENT_LATLON.maxLon, CROP_X_FRACTION.start),
  maxLon: lerp(FULL_EXTENT_LATLON.minLon, FULL_EXTENT_LATLON.maxLon, CROP_X_FRACTION.end),
  minLat: lerp(FULL_EXTENT_LATLON.minLat, FULL_EXTENT_LATLON.maxLat, 1 - CROP_Y_FRACTION.end),
  maxLat: lerp(FULL_EXTENT_LATLON.minLat, FULL_EXTENT_LATLON.maxLat, 1 - CROP_Y_FRACTION.start),
} as const

// Tamaño real del terreno en metros — 1 unidad de escena = 1 metro
export const TERRAIN_WIDTH_M = TERRAIN_EXTENT_ORIG.maxX - TERRAIN_EXTENT_ORIG.minX
export const TERRAIN_DEPTH_M = TERRAIN_EXTENT_ORIG.maxY - TERRAIN_EXTENT_ORIG.minY

// Rango de elevación estimado (no tenemos los metros reales que codifica la escala de
// grises) — típico para la zona de Antioquia entre el cañón del Cauca y la cordillera.
export const TERRAIN_MIN_ELEVATION_M = 400
export const TERRAIN_MAX_ELEVATION_M = 3200
export const TERRAIN_RELIEF_M = TERRAIN_MAX_ELEVATION_M - TERRAIN_MIN_ELEVATION_M

// Resolución de la malla — un vértice por pixel sería inviable, así que se muestrea el
// heightmap a esta grilla, a razón de METERS_PER_VERTEX metros por vértice.
export const TERRAIN_METERS_PER_VERTEX = 100
export const TERRAIN_WIDTH_SEGMENTS = Math.round(TERRAIN_WIDTH_M / TERRAIN_METERS_PER_VERTEX)
export const TERRAIN_DEPTH_SEGMENTS = Math.round(TERRAIN_DEPTH_M / TERRAIN_METERS_PER_VERTEX)

export const HEIGHTMAP_URL = heightmapUrl
