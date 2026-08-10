// services/osm/coordinateTransform.ts
// Convierte lat/lon (EPSG:4326) a metros locales X/Z, con el origen en el punto de
// referencia de la ciudad (CITY_REFERENCE = 0,0 del juego). Todas las cuadras usan
// el MISMO transformer, así comparten un único sistema de coordenadas.
// Adecuado solo para áreas pequeñas (<~50 km), donde la proyección equirectangular
// es suficientemente precisa. No usar para tramos largos.

import type { Point2D } from '../geometry/types.ts'

const EARTH_RADIUS = 6371000 // metros, radio medio de la Tierra
const DEG_TO_RAD = Math.PI / 180

interface LatLon {
  refLat: number
  refLon: number
}

export function makeGeoTransformer(reference: LatLon) {
  const scaleLon = EARTH_RADIUS * Math.cos(reference.refLat * DEG_TO_RAD)

  return {
    // Convierte lat/lon a metros locales respecto al punto de referencia (0,0 del juego).
    toLocal(lat: number, lon: number): Point2D {
      // X negado: en pantalla +x apunta hacia la izquierda del jugador cuando mira al
      // Norte (+z); sin la negación el mapa queda espejado Este<->Oeste (las calles de
      // la derecha salen a la izquierda y viceversa).
      const x = -(lon - reference.refLon) * scaleLon * DEG_TO_RAD
      const z = (lat - reference.refLat) * EARTH_RADIUS * DEG_TO_RAD
      return { x, z }
    },
  }
}