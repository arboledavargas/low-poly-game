// services/terrain/tiffReader.ts
// Lector mínimo de GeoTIFF para el DEM de ALOS PALSAR (AP_*_RT1.dem.tif). No carga el
// archivo completo (75 MB): lee por rangos de bytes contra una fuente genérica
// (fs en node, fetch con Range en el navegador). Conocimientos asumidos del dataset:
//   - TIFF little-endian, 1 IFD, 1 muestra por píxel, sin compresión.
//   - Datos int16 (SampleFormat=2, 16 bits).
//   - Georreferenciación vía ModelPixelScale (12.5 m) + ModelTiepoint (UTM 18N).
//   - RowsPerStrip=1 y strips contiguos: el dataset completo es UN buffer lineal de
//     píxeles; un sub-rect es un único rango de bytes contiguo.
// No depende de OSM ni del juego: produce un rect de elevación en UTM.

export interface ByteSource {
  readonly size: number
  read(start: number, end: number): Promise<Uint8Array>
}

export interface DemRect {
  cols: number
  rows: number
  // Grid row-major (fila 0 = fila superior / norte). Valores en metros.
  values: Float32Array
  // UTM en el CENTRO del píxel (col,row): e = minE + col*step, n = maxN - row*step
  minE: number
  maxN: number
  step: number
}

export interface DemTiff {
  width: number
  height: number
  stepX: number
  stepY: number
  // UTM del centro del píxel (0,0) según tiepoint.
  originE: number
  originN: number
  // Lee un sub-rect (en píxeles; col indizado 0..width-1, row 0..height-1, row=N hacia
  // el norte). Devuelve una nueva rejilla desacoplada del archivo.
  readRect(minCol: number, minRow: number, cols: number, rows: number): Promise<DemRect>
  // Lee el sub-rect que cubre un bbox UTM (bordes inclusivos de píxel).
  readUtmRect(minE: number, maxN: number, maxE: number, minN: number): Promise<DemRect>
}

interface IfdReading {
  le: boolean
  ifdOffset: number
  numEntries: number
  entries: Array<{ tag: number; type: number; count: number; inline: boolean; raw: number }>
}

export class TiffOpenError extends Error {}

function typeSize(type: number): number {
  switch (type) {
    case 1: return 1 // UBYTE
    case 2: return 1 // ASCII
    case 3: return 2 // SHORT
    case 4: return 4 // LONG
    case 5: return 8 // RATIONAL
    case 6: return 1 // SBYTE
    case 7: return 1 // BYTE/UNDEFINED
    case 9: return 4 // SLONG
    case 11: return 4 // FLOAT
    case 12: return 8 // DOUBLE
    default: return 1
  }
}

function makeView(b: Uint8Array): DataView {
  return new DataView(b.buffer, b.byteOffset, b.byteLength)
}

async function readIfd(src: ByteSource): Promise<IfdReading> {
  const header = await src.read(0, 8)
  if (header.length < 8) throw new TiffOpenError('archivo demasiado corto para ser un TIFF')
  const magic = header[0] === 0x49 && header[1] === 0x49 ? 0x4949 : header[0] === 0x4d && header[1] === 0x4d ? 0x4d4d : 0
  if (magic === 0) throw new TiffOpenError('cabecera TIFF no válida')
  const le = magic === 0x4949
  const hdv = makeView(header)
  const ifdOffset = le ? hdv.getUint32(4, true) : hdv.getUint32(4, false)

  const ifdTail = await src.read(ifdOffset, ifdOffset + 2)
  if (ifdTail.length < 2) throw new TiffOpenError('IFD fuera de los límites del archivo')
  const td = makeView(ifdTail)
  const numEntries = le ? td.getUint16(0, true) : td.getUint16(0, false)

  const ifdBlock = await src.read(ifdOffset, ifdOffset + 2 + numEntries * 12)
  if (ifdBlock.length < 2 + numEntries * 12) throw new TiffOpenError('IFD truncado')
  const dv = makeView(ifdBlock)

  const u16 = (o: number) => (le ? dv.getUint16(o, true) : dv.getUint16(o, false))
  const u32 = (o: number) => (le ? dv.getUint32(o, true) : dv.getUint32(o, false))

  const entries: IfdReading['entries'] = []
  for (let i = 0; i < numEntries; i++) {
    const e = 2 + i * 12
    const tag = u16(e)
    const type = u16(e + 2)
    const count = u32(e + 4)
    const raw = u32(e + 8)
    entries.push({ tag, type, count, inline: typeSize(type) * count <= 4, raw })
  }
  return { le, ifdOffset, numEntries, entries }
}

// Lee los valores externos (tablas de strips, pixel scale y tiepoint) que viven fuera
// del IFD. Devuelve un mapa ptr -> DataView para consultar después.
async function readExternal(
  src: ByteSource,
  { entries }: IfdReading,
): Promise<Map<number, DataView>> {
  const ptrs = new Set<number>()
  for (const en of entries) {
    if (en.inline) continue
    const { tag } = en
    if (tag === 273 || tag === 279 || tag === 33550 || tag === 33922) ptrs.add(en.raw)
  }
  const reads = [...ptrs].map(async (ptr) => {
    const en = [...entries].find((x) => x.raw === ptr && !x.inline)
    const size = en ? typeSize(en.type) * en.count : 0
    return { ptr, buf: await src.read(ptr, ptr + size) }
  })
  const done = await Promise.all(reads)
  return new Map(done.map((d) => [d.ptr, makeView(d.buf)]))
}

export async function openDemTiff(src: ByteSource): Promise<DemTiff> {
  const ifd = await readIfd(src)
  const ext = await readExternal(src, ifd)
  const { le } = ifd

  let width = 0
  let height = 0
  let bits = 0
  let sampleFormat = 1
  let samplesPerPixel = 1
  let rowsPerStrip = 0
  let originE = 0
  let originN = 0
  let stepX = 0
  let stepY = 0

  const readU32Ext = (ptr: number, idx: number): number => {
    const dvE = ext.get(ptr)
    if (!dvE) throw new TiffOpenError('sin tabla externa')
    return le ? dvE.getUint32(idx * 4, true) : dvE.getUint32(idx * 4, false)
  }
  const readF64Ext = (ptr: number, idx: number): number => {
    const dvE = ext.get(ptr)
    if (!dvE) throw new TiffOpenError('sin tabla externa')
    return le ? dvE.getFloat64(idx * 8, true) : dvE.getFloat64(idx * 8, false)
  }

  let stripOffsetsPtr = 0
  let stripOffsetsCount = 0
  let stripCountsPtr = 0
  let stripCountsCount = 0
  let scalePtr = 0
  let tiepointPtr = 0

  for (const en of ifd.entries) {
    switch (en.tag) {
      case 256: width = en.raw; break // SHORT c=1: raw contiene el valor
      case 257: height = en.raw; break
      case 258: bits = en.raw; break
      case 277: samplesPerPixel = en.raw; break
      case 278: rowsPerStrip = en.raw; break
      case 339: sampleFormat = en.raw; break
      case 273: stripOffsetsPtr = en.inline ? 0 : en.raw; stripOffsetsCount = en.count; break
      case 279: stripCountsPtr = en.inline ? 0 : en.raw; stripCountsCount = en.count; break
      case 33550: scalePtr = en.raw; break
      case 33922: tiepointPtr = en.raw; break
    }
  }

  if (width === 0 || height === 0) throw new TiffOpenError('el TIFF no declara dimensiones')
  if (samplesPerPixel !== 1) throw new TiffOpenError('solo se soporta 1 muestra por píxel')
  if (!(bits === 16 && (sampleFormat === 2 || sampleFormat === 1))) {
    throw new TiffOpenError(`formato de píxel no soportado: bits=${bits}, format=${sampleFormat}`)
  }

  const stripOffsets = new Uint32Array(stripOffsetsCount)
  for (let k = 0; k < stripOffsetsCount; k++) stripOffsets[k] = readU32Ext(stripOffsetsPtr, k)
  const stripCounts = new Uint32Array(stripCountsCount)
  for (let k = 0; k < stripCountsCount; k++) stripCounts[k] = readU32Ext(stripCountsPtr, k)

  stepX = readF64Ext(scalePtr, 0)
  stepY = readF64Ext(scalePtr, 1)
  originE = readF64Ext(tiepointPtr, 3)
  originN = readF64Ext(tiepointPtr, 4)

  if (stepX === 0 || stepY === 0) throw new TiffOpenError('sin ModelPixelScale')
  if (stripOffsets.length === 0 || stripCounts.length === 0) throw new TiffOpenError('sin strips')
  if (rowsPerStrip !== 1) throw new TiffOpenError('el lector requiere RowsPerStrip=1')

  // Péxeles contiguos: offset del píxel (col,row) = stripOffsets[0] + (row*width + col) * 2
  const base = stripOffsets[0]

  async function readRect(minCol: number, minRow: number, cols: number, rows: number): Promise<DemRect> {
    minCol = Math.max(0, Math.min(width - 1, minCol | 0))
    minRow = Math.max(0, Math.min(height - 1, minRow | 0))
    cols = Math.min(width - minCol, Math.max(0, cols | 0))
    rows = Math.min(height - minRow, Math.max(0, rows | 0))
    if (cols === 0 || rows === 0) {
      return { cols, rows, values: new Float32Array(0), minE: originE + minCol * stepX, maxN: originN - minRow * stepY, step: stepX }
    }
    const start = base + (minRow * width + minCol) * 2
    const end = base + ((minRow + rows - 1) * width + (minCol + cols)) * 2
    const bytes = await src.read(start, end)
    if (bytes.length < end - start) throw new TiffOpenError('el rango del sub-rect excede el archivo')
    const dvR = makeView(bytes)
    const values = new Float32Array(cols * rows)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        values[r * cols + c] = le ? dvR.getInt16((r * width + c) * 2, true) : dvR.getInt16((r * width + c) * 2, false)
      }
    }
    return { cols, rows, values, minE: originE + minCol * stepX, maxN: originN - minRow * stepY, step: stepX }
  }

  async function readUtmRect(minE: number, maxN: number, maxE: number, minN: number): Promise<DemRect> {
    const minCol = Math.floor((minE - originE) / stepX)
    const maxCol = Math.floor((maxE - originE) / stepX)
    const minRow = Math.floor((originN - maxN) / stepY)
    const maxRow = Math.floor((originN - minN) / stepY)
    return readRect(minCol, minRow, maxCol - minCol + 1, maxRow - minRow + 1)
  }

  return { width, height, stepX, stepY, originE, originN, readRect, readUtmRect }
}