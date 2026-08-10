// services/osm/config.ts
// Configuración global del dataset OSM. UN SOLO punto de verdad: `CITY_CENTER` define
// el centro de la zona a cargar; de él se deriva tanto el ORIGEN del sistema de
// coordenadas del juego (0,0) como el bbox geográfico (`BLOCKS`) que se descarga.
// Para mover el mapa entero, cambiar `CITY_CENTER` (y, opcionalmente, `BLOCK_RADIUS_M`):
// calles y montañas se mueven juntas, el jugador (que spawnea en 0,0) queda dentro de
// la zona central.

import type { OSMBounds } from './types.ts'

// Centro de la zona activa (game origin 0,0). Un solo punto a editar para cambiar de área.
export const CITY_CENTER = {
  refLat: 6.291024088705841,
  refLon: -75.55341771854675
} as const

// Radio medio de la zona a descargar, en metros (rielraje de "cuánta ciudad se ve").
// El bbox geográfico se deriva a ±BLOCK_RADIUS_M alrededor de CITY_CENTER.
export const BLOCK_RADIUS_M = 125

export const CITY_REFERENCE = CITY_CENTER

const EARTH_RADIUS = 6371000
const DEG_TO_RAD = Math.PI / 180
// Escala de lon al radio del centro (equivale al scaleLon de makeGeoTransformer, así el
// bbox derivado es cuadrado en metros y no en grados).
const meterToLon = (1 / (EARTH_RADIUS * Math.cos(CITY_CENTER.refLat * DEG_TO_RAD))) / DEG_TO_RAD
const meterToLat = (1 / EARTH_RADIUS) / DEG_TO_RAD

// Bbox geográfico que cubre ±BLOCK_RADIUS_M alrededor del centro, en metros del juego.
// Se expresa como OSMBounds (lat/lon) porque lo consumen demLoader y osmArchitect.
const derivedBlocks: OSMBounds[] = [
  {
    minLat: CITY_CENTER.refLat - BLOCK_RADIUS_M * meterToLat,
    minLon: CITY_CENTER.refLon - BLOCK_RADIUS_M * meterToLon,
    maxLat: CITY_CENTER.refLat + BLOCK_RADIUS_M * meterToLat,
    maxLon: CITY_CENTER.refLon + BLOCK_RADIUS_M * meterToLon,
  },
]

export const BLOCKS: OSMBounds[] = derivedBlocks
