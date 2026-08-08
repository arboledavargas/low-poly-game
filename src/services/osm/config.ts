// services/osm/config.ts
// Configuración global del dataset OSM. El punto de referencia de la ciudad es el
// ORIGEN del sistema de coordenadas del juego (0,0). Todas las cuadras descargadas
// se proyectan contra ese punto, así comparten un mismo sistema de metros X/Z.

// Punto de referencia de la ciudad: donde queda el origen (0,0) del juego.
// Debe estar centrado en la cuadra "activa" para que el jugador (que spawnea en 0,0)
// quede parado dentro de ella. Cambiar a mano para mover el mapa entero.
export const CITY_REFERENCE = {
  refLat: 6.25134,
  refLon: -75.57006,
} as const

// Lista de cuadras a cargar. Agregar/editar bboxes aquí para ir sumando manzanas.
import type { OSMBounds } from './types.ts'

export const BLOCKS: OSMBounds[] = [
  // Cuadra céntrica de Medellín (centrada en CITY_REFERENCE, ~250m de lado)
  {
    minLat: 6.2502,
    minLon: -75.5712,
    maxLat: 6.2524,
    maxLon: -75.5689,
  },
]