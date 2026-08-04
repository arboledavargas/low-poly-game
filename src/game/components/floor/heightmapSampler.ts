// game/components/floor/heightmapSampler.ts
// Dibuja la imagen del DEM (o un recorte de ella) en un canvas y la resamplea a una
// grilla chica (widthSegments+1 x depthSegments+1) para poder usarla para desplazar vértices.

export interface SourceCrop {
  xStart: number // fracciones 0..1 de la imagen original
  xEnd: number
  yStart: number
  yEnd: number
}

export async function sampleHeightmap(
  url: string,
  gridWidth: number,
  gridDepth: number,
  crop?: SourceCrop
): Promise<Float32Array> {
  const image = await loadImage(url)

  const sx = crop ? crop.xStart * image.width : 0
  const sy = crop ? crop.yStart * image.height : 0
  const sw = crop ? (crop.xEnd - crop.xStart) * image.width : image.width
  const sh = crop ? (crop.yEnd - crop.yStart) * image.height : image.height

  const canvas = document.createElement('canvas')
  canvas.width = gridWidth
  canvas.height = gridDepth
  const ctx = canvas.getContext('2d')!
  // el DEM es escala de grises: al reducir la resolución dejamos que el navegador
  // promedie los pixels (mejor que un nearest-neighbor, que perdería picos/valles finos)
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, gridWidth, gridDepth)

  const { data } = ctx.getImageData(0, 0, gridWidth, gridDepth)
  const heights = new Float32Array(gridWidth * gridDepth)
  for (let i = 0; i < heights.length; i++) {
    heights[i] = data[i * 4] / 255 // canal R (R=G=B en escala de grises), normalizado 0..1
  }
  return heights
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}
