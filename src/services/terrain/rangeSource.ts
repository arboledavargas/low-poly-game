// services/terrain/rangeSource.ts
// ByteSource para el navegador: lectura por peticiones fetch con cabecera Range, para
// NO descargar el raster completo (75 MB) y poder pedir solo el sub-rect que interesa.
// El servidor (dev con vite: /public/) sirve el archivo con soporte de respuestas
// parciales (206). Ruta por defecto: /dem/AP_07995_FBD_F0110_RT1.dem.tif (public/ de Vite).

import type { ByteSource } from './tiffReader.ts'

// Ruta pública del DEM, servida desde / por Vite (dev) y hosting estático (producción).
export const DEM_URL = '/dem/AP_07995_FBD_F0110_RT1.dem.tif'

export async function httpRangeDemSource(url: string = DEM_URL): Promise<ByteSource> {
  const probe = await fetch(url, { headers: { Range: 'bytes=0-0' } })
  if (probe.status !== 200 && probe.status !== 206) {
    throw new Error(`DEM no disponible en ${url} (status ${probe.status})`)
  }
  const contentRange = probe.headers.get('content-range')
  if (!contentRange) throw new Error(`El servidor no responde 206/Range para ${url}`)
  const size = Number(/\/\s*(\d+)$/.exec(contentRange)?.[1] ?? 0)

  return {
    size,
    async read(start: number, end: number): Promise<Uint8Array> {
      if (end > size) end = size
      if (start >= end) return new Uint8Array(0)
      const res = await fetch(url, { headers: { Range: `bytes=${start}-${end - 1}` } })
      if (res.status !== 200 && res.status !== 206) {
        throw new Error(`fallo al leer DEM rango ${start}-${end} (status ${res.status})`)
      }
      return new Uint8Array(await res.arrayBuffer())
    },
  }
}