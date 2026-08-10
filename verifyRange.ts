import { readFile } from 'node:fs/promises'
import { openDemTiff, type ByteSource } from './src/services/terrain/tiffReader.ts'
import { loadElevationGrid } from './src/services/terrain/demLoader.ts'

const fileSource = (path: string): ByteSource => {
  let size: number | null = null
  return {
    get size() { return size! },
    async read(start: number, end: number) {
      const h = await readFile(path)
      size = h.byteLength
      return new Uint8Array(h.buffer.slice(start, Math.min(end, size!)))
    },
  }
}

const src = fileSource('./public/dem/AP_07995_FBD_F0110_RT1.dem.tif')
const grid = await loadElevationGrid(src, { margin: 800 })
const baseY = grid.data[Math.round(grid.rows / 2) * grid.cols + Math.round(grid.cols / 2)]

let min = Infinity, max = -Infinity
for (let i = 0; i < grid.data.length; i++) {
  const y = grid.data[i] - baseY
  if (y < min) min = y
  if (y > max) max = y
}
console.log('area cargada (margen 800m): elevacion relativa baseY(centro)')
console.log('  rango', min.toFixed(1), '..', max.toFixed(1), 'm  (piso plano en 0)')
console.log('  muestra central (ciudad, radio ~200m):')
for (let r = Math.round(grid.rows/2)-8; r <= Math.round(grid.rows/2)+8; r+=8) {
  let row = ''
  for (let c = Math.round(grid.cols/2)-8; c <= Math.round(grid.cols/2)+8; c+=8) {
    row += (grid.data[r*grid.cols+c]-baseY).toFixed(1).padStart(6)
  }
  console.log(row)
}
