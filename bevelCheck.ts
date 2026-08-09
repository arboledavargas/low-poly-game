import { loadMapArea } from './src/services/osm/maparea.ts'
import { BLOCKS } from './src/services/osm/config.ts'
import { generateHousingBlock } from './src/services/housing/index.ts'
import { sub } from './src/services/housing/geometry.ts'
import type { OSMBounds, MapArea } from './src/services/osm/types.ts'
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import type { Point2D, Polygon } from './src/services/housing/types.ts'

const CACHE = '_blocksCache.json'
async function loadCached(bounds: OSMBounds): Promise<MapArea> {
  const key = `${bounds.maxLat},${bounds.minLon}`
  if (existsSync(CACHE)) {
    const all = JSON.parse(readFileSync(CACHE, 'utf-8'))
    if (all[key]) return all[key]
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const a = await loadMapArea(bounds)
      const all = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf-8')) : {}
      all[key] = a
      writeFileSync(CACHE, JSON.stringify(all))
      return a
    } catch {
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
  throw new Error('no carga')
}

function angleDegAt(p: Point2D[], i: number): number {
  const n = p.length
  const cur = p[i]
  const prev = p[(i - 1 + n) % n]
  const next = p[(i + 1) % n]
  const u = sub(cur, prev)
  const v = sub(next, cur)
  return (Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y) * 180) / Math.PI
}

function minAngleDeg(p: Point2D[]): number {
  let m = Infinity
  for (let i = 0; i < p.length; i++) m = Math.min(m, angleDegAt(p, i))
  return m
}

function polygonAxes(p: Point2D[]): Point2D[] {
  const axes: Point2D[] = []
  for (let i = 0; i < p.length; i++) {
    const e = { x: p[(i + 1) % p.length].x - p[i].x, y: p[(i + 1) % p.length].y - p[i].y }
    axes.push({ x: -e.y, y: e.x })
  }
  return axes
}

function penetration(a: Point2D[], b: Point2D[]): number {
  let minOverlap = Infinity
  for (const ax of polygonAxes(a).concat(polygonAxes(b))) {
    const len = Math.hypot(ax.x, ax.y) || 1
    const nx = ax.x / len
    const ny = ax.y / len
    let minA = Infinity
    let maxA = -Infinity
    for (const v of a) {
      const t = v.x * nx + v.y * ny
      if (t < minA) minA = t
      if (t > maxA) maxA = t
    }
    let minB = Infinity
    let maxB = -Infinity
    for (const v of b) {
      const t = v.x * nx + v.y * ny
      if (t < minB) minB = t
      if (t > maxB) maxB = t
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB)
    if (overlap <= 0) return 0
    minOverlap = Math.min(minOverlap, overlap)
  }
  return minOverlap
}

async function main() {
  let total = 0
  let triangles = 0
  let sharp = 0
  let overlaps = 0
  const vertsCounts = new Map<number, number>()
  const ratios: number[] = []
  for (const bounds of BLOCKS) {
    const area = await loadCached(bounds)
    for (const block of area.blocks) {
      const poly: Polygon = block.points.map((p: any) => ({ x: p.x, y: p.z })) as Polygon
      const { houses } = generateHousingBlock(poly, { count: 9999, seed: 1 })
      for (const h of houses) {
        total++
        if (h.polygon.length <= 3) triangles++
        const mad = minAngleDeg(h.polygon)
        if (mad < 50) {
          sharp++
          const angs: string[] = []
          for (let k = 0; k < h.polygon.length; k++) angs.push(angleDegAt(h.polygon, k).toFixed(0))
          console.log(
            `  <50: verts=${h.polygon.length} ang=[${angs.join(',')}] poly=${JSON.stringify(h.polygon.map((p) => [p.x, p.y].map((n) => n.toFixed(1))))}`,
          )
        }

        vertsCounts.set(h.polygon.length, (vertsCounts.get(h.polygon.length) ?? 0) + 1)
        ratios.push(h.depth / h.width)
      }
      for (let i = 0; i < houses.length; i++) {
        for (let j = i + 1; j < houses.length; j++) {
          if (penetration(houses[i].polygon, houses[j].polygon) > 0.05) overlaps++
        }
      }
    }
  }
  const verts = [...vertsCounts.entries()].sort((a, b) => a[0] - b[0])
  console.log(`casas: ${total}`)
  console.log(`triángulos (≤3 vértices): ${triangles}`)
  console.log(`con ángulo <50°: ${sharp}`)
  console.log(`pares con solape real: ${overlaps}`)
  console.log(`distribución de vértices: ${JSON.stringify(verts)}`)
  const sortedRatios = [...ratios].sort((a, b) => a - b)
  console.log(
    `ratio p50=${sortedRatios[Math.floor(sortedRatios.length / 2)].toFixed(2)} max=${sortedRatios[sortedRatios.length - 1].toFixed(2)}`,
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})