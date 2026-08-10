// services/terrain/drape.ts
// Motor de "impresión" de la ciudad sobre el terreno: toma geometría 2D pura (X/Z,
// la que vive en el blackboard), la subdivide a la resolución de la rejilla del DEM y
// proyecta cada vértice sobre la superficie (y = heightAt − baseY + lift). El
// pipeline 2D NO se toca: este módulo es solo consumo, produce bufferGeometry listas
// para pintar.
//
// Triangulación:
//  - Solo contorno (calles, lotes, líneas): triangulateShape de three (ear-clipping)
//    sobre la poligonal subdividida. Maneja polígonos cóncavos sin helpers.
//  - Con relleno interior (cuadras grandes que deben seguir lomas/cañadas):
//    DelaunayTriangulationBuilder de jsts sobre contorno subdividido + sitios DEM; los
//    triángulos con centroide fuera del anillo se descartan. Así el interior de cada
//    cuadra sigue el relieve del DEM, no una tapa plana.

import * as THREE from 'three'
import DelaunayTriangulationBuilder from 'jsts/org/locationtech/jts/triangulate/DelaunayTriangulationBuilder.js'
import { geometryFactory, toCoordinate } from '../geometry/jsts.ts'
import type { SurfaceModel } from './surfaceModel.ts'
import type { Point2D } from '../geometry/types.ts'

export interface DrapeOptions {
  // Cota base que se resta a la elevación (ancla el mundo en y≈0). Debe ser
  // heightAt(0,0) para toda la escena, así el origen del juego queda en el suelo.
  baseY: number
  // Separación máxima entre vértices al subdividir el contorno (m). Por defecto usa
  // el paso de la rejilla del DEM (cada vértice cae en una esquina de celda).
  maxStep?: number
  // Elevación extra sobre el terreno (para apilar capas sin z-fighting).
  lift?: number
  // Incluir vértices interiores de la rejilla DEM dentro del polígono: solo si el
  // polígono es grande y debe seguir el relieve, no una tapa plana. Default false.
  fillInterior?: boolean
}

export interface DrapedGeometry {
  positions: Float32Array
  index: Uint32Array
}

// Elevación anclada + lift de un punto del mundo.
function yAt(surface: SurfaceModel, x: number, z: number, baseY: number, lift: number): number {
  return surface.heightAt(x, z) - baseY + lift
}

// Subdivide el anillo hasta que ningún borde supere maxStep (inserta puntos sobre los
// segmentos, interpolando en X/Z). No duplica el cierre: el último == primero lo
// conserva, con cuidado de no repetir vértices consecutivos.
function subdivideRing(ring: readonly Point2D[], maxStep: number): Point2D[] {
  const out: Point2D[] = []
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i]
    const b = ring[i + 1]
    out.push(a)
    const dist = Math.hypot(b.x - a.x, b.z - a.z)
    const steps = Math.max(1, Math.ceil(dist / maxStep))
    for (let s = 1; s < steps; s++) {
      const t = s / steps
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
    }
  }
  // el último punto del ring original (== primero) lo dejamos fuera si ya está.
  const last = ring[ring.length - 1]
  const first = ring[0]
  if (!(last.x === first.x && last.z === first.z)) out.push(last)
  return out
}

// Vértices de la rejilla DEM estrictamente dentro del anillo (para "rellenar" el
// interior del polígono con el relieve). Itera solo el bbox del anillo.
function interiorGridPoints(ring: readonly Point2D[], surface: SurfaceModel): Point2D[] {
  const { minX, minZ, step, cols, rows } = surface.size()
  let minXp = Infinity
  let minZp = Infinity
  let maxXp = -Infinity
  let maxZp = -Infinity
  for (const p of ring) {
    minXp = Math.min(minXp, p.x)
    minZp = Math.min(minZp, p.z)
    maxXp = Math.max(maxXp, p.x)
    maxZp = Math.max(maxZp, p.z)
  }
  const c0 = Math.max(0, Math.floor((minXp - minX) / step) - 1)
  const c1 = Math.min(cols - 1, Math.ceil((maxXp - minX) / step) + 1)
  const r0 = Math.max(0, Math.floor((minZp - minZ) / step) - 1)
  const r1 = Math.min(rows - 1, Math.ceil((maxZp - minZ) / step) + 1)

  const pts: Point2D[] = []
  for (let r = r0; r <= r1; r++) {
    const z = minZ + r * step
    for (let c = c0; c <= c1; c++) {
      const x = minX + c * step
      if (pointInRing(x, z, ring)) pts.push({ x, z })
    }
  }
  return pts
}

// Convierte un polígono Point2D (cerrado o no) en una bufferGeometry drapeada.
// `fillInterior` decide si se rellena el interior con el relieve (ConformingDelaunay)
// o basta el contorno (ear-clipping) — para polígonos pequeños/finos igualar es más
// barato y suficiente.
export function drapePolygon(points: readonly Point2D[], surface: SurfaceModel, options: DrapeOptions): DrapedGeometry {
  const { baseY, lift = 0 } = options
  const maxStep = options.maxStep ?? surface.size().step
  const contour = subdivideRing(points, maxStep)

  if (options.fillInterior) {
    return delaunayFill(contour, interiorGridPoints(contour, surface), surface, baseY, lift, points)
  }
  return earClipFill(contour, surface, baseY, lift)
}

// Ear-clipping sobre el contorno (THREE.ShapeUtils.triangulateShape). Las coordenadas
// van a un Shape como (x, z): solo importa el plano, la Y se asigna después.
function earClipFill(contour: Point2D[], surface: SurfaceModel, baseY: number, lift: number): DrapedGeometry {
  if (contour.length < 3) return { positions: new Float32Array(0), index: new Uint32Array(0) }
  const shape = new THREE.Shape()
  contour.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, p.z)
    else shape.lineTo(p.x, p.z)
  })
  shape.closePath()

  const verts = contour.map((p) => new THREE.Vector2(p.x, p.z))
  const tris = THREE.ShapeUtils.triangulateShape(verts, [])

  const positions = new Float32Array(contour.length * 3)
  contour.forEach((p, i) => {
    positions[i * 3] = p.x
    positions[i * 3 + 1] = yAt(surface, p.x, p.z, baseY, lift)
    positions[i * 3 + 2] = p.z
  })
  const index = new Uint32Array(tris.length * 3)
  tris.forEach((t, i) => {
    index[i * 3] = t[0]
    index[i * 3 + 1] = t[1]
    index[i * 3 + 2] = t[2]
  })
  return { positions, index }
}

// Relleno interior con DelaunayTriangulationBuilder + recorte: los triángulos del DT
// recubren el casco convexo de (contorno + sitios); los que tienen el centroide fuera
// del anillo original se descartan, así el interior sigue el relieve del DEM. El anillo
// subdividido aporta los vértices del borde, los sitios interiores el relieve.
// (La alternativa ConformingDelaunay respeta constraints exactos pero el jsts 2.12.1
// rompe con "segsToInsert.removeAll is not a function" en enforceGabriel — no confiable.)
function delaunayFill(
  contour: Point2D[],
  interiors: Point2D[],
  surface: SurfaceModel,
  baseY: number,
  lift: number,
  shell: readonly Point2D[]
): DrapedGeometry {
  // sin sitios interiores, ear-clip es igual de bueno y más barato
  if (interiors.length === 0) return earClipFill(contour, surface, baseY, lift)

  const sites = [...contour, ...interiors].map(toCoordinate)
  const builder = new DelaunayTriangulationBuilder()
  builder.setSites(geometryFactory.createMultiPointFromCoords(sites))

  const triList = builder.getSubdivision().getTriangleVertices(false)

  // índice de vértices deduplicados por clave redondeada (evita grietas entre
  // triángulos que comparten coordenadas con leve error de coma flotante).
  const keyOf = (x: number, z: number) => `${x.toFixed(4)},${z.toFixed(4)}`
  const vertIndex = new Map<string, number>()
  const vertPos: number[] = []
  const index: number[] = []

  for (let t = 0; t < triList.size(); t++) {
    const verts = triList.get(t)
    const pts = [0, 1, 2].map((k) => ({ x: verts[k].getCoordinate().x, z: verts[k].getCoordinate().y }))
    // centroide del triángulo dentro del anillo original (clip de concavidad)
    const cx = (pts[0].x + pts[1].x + pts[2].x) / 3
    const cz = (pts[0].z + pts[1].z + pts[2].z) / 3
    if (!pointInRing(cx, cz, shell)) continue

    const triIdx: number[] = []
    for (const p of pts) {
      const key = keyOf(p.x, p.z)
      let idx = vertIndex.get(key)
      if (idx === undefined) {
        idx = vertPos.length / 3
        vertIndex.set(key, idx)
        vertPos.push(p.x, yAt(surface, p.x, p.z, baseY, lift), p.z)
      }
      triIdx.push(idx)
    }
    index.push(triIdx[0], triIdx[1], triIdx[2])
  }

  return { positions: new Float32Array(vertPos), index: new Uint32Array(index) }
}

// Elevaciones de una polilínea abierta (centerline de calle, contorno de lote): cada
// vértice recibe su altitud anclada + lift. Devuelve Vector3 listos para <Line>.
export function drapeLine(points: readonly Point2D[], surface: SurfaceModel, options: Pick<DrapeOptions, 'baseY' | 'lift'>): THREE.Vector3[] {
  const { baseY, lift = 0 } = options
  return points.map((p) => new THREE.Vector3(p.x, yAt(surface, p.x, p.z, baseY, lift), p.z))
}

// Triangula una vía como CINTA a lo largo de su centerline (eje axial), no como
// ear-clip del contorno del buffer: por cada punto del eje se offsetea a width/2 a
// izquierda y derecha y se conectan en quads. Las tiras de una calle real son largas
// y delgadas; un ear-clip de ese contorno cerrado produce montones de triángulos
// degenerados (slivers) que al drapear se ven como paredes verticales tipo "cuneta".
// La cinta sigue el eje: cada quad cruza las dos cotas y la pendiente queda suave.
// Los extremos quedan planos (sin gorra redondeada): en cruces se superponen con
// otros segmentos (el CrossingPainter pintará la gorra), y acá es invisible por
// compartir color/lift.
export function drapeRibbon(
  centerline: readonly Point2D[],
  width: number,
  surface: SurfaceModel,
  options: DrapeOptions
): DrapedGeometry {
  const { baseY, lift = 0 } = options
  const maxStep = options.maxStep ?? surface.size().step
  const half = width / 2

  // Subdivide el eje para que cada vértice caiga en una esquina del DEM.
  const axis: Point2D[] = []
  for (let i = 0; i < centerline.length - 1; i++) {
    const a = centerline[i]
    const b = centerline[i + 1]
    const dist = Math.hypot(b.x - a.x, b.z - a.z)
    const steps = Math.max(1, Math.ceil(dist / maxStep))
    for (let s = 0; s < steps; s++) {
      axis.push({ x: a.x + (b.x - a.x) * (s / steps), z: a.z + (b.z - a.z) * (s / steps) })
    }
  }
  axis.push(centerline[centerline.length - 1])
  if (axis.length < 2) return { positions: new Float32Array(0), index: new Uint32Array(0) }

  // Normal por vértice: promedio de las normales de los dos tramos incidentes (para
  // que los giros queden en pico, no cortados).
  const normals: Array<{ nx: number; nz: number }> = []
  for (let i = 0; i < axis.length; i++) {
    const prev = axis[Math.max(0, i - 1)]
    const next = axis[Math.min(axis.length - 1, i + 1)]
    let dx = next.x - prev.x
    let dz = next.z - prev.z
    const len = Math.hypot(dx, dz) || 1
    dx /= len
    dz /= len
    normals.push({ nx: -dz, nz: dx })
  }

  // Dos filas de vértices: izquierda (L), derecha (R). Vértice i comparte eje i.
  const positions = new Float32Array(axis.length * 2 * 3)
  const vertexAt = (row: number, col: number) => {
    const p = axis[col]
    const n = normals[col]
    if (row === 0) {
      positions[(col * 2) * 3] = p.x + n.nx * half
      positions[(col * 2) * 3 + 1] = yAt(surface, p.x + n.nx * half, p.z + n.nz * half, baseY, lift)
      positions[(col * 2) * 3 + 2] = p.z + n.nz * half
    } else {
      positions[(col * 2 + 1) * 3] = p.x - n.nx * half
      positions[(col * 2 + 1) * 3 + 1] = yAt(surface, p.x - n.nx * half, p.z - n.nz * half, baseY, lift)
      positions[(col * 2 + 1) * 3 + 2] = p.z - n.nz * half
    }
  }
  for (let i = 0; i < axis.length; i++) {
    vertexAt(0, i)
    vertexAt(1, i)
  }

  // Quads: [L_i, R_i, L_{i+1}] + [R_i, R_{i+1}, L_{i+1}]
  const index: number[] = []
  for (let i = 0; i < axis.length - 1; i++) {
    const Li = i * 2
    const Ri = i * 2 + 1
    const Ln = (i + 1) * 2
    const Rn = (i + 1) * 2 + 1
    index.push(Li, Ri, Ln, Ri, Rn, Ln)
  }

  return { positions, index: new Uint32Array(index) }
}

// Punto dentro de un anillo simple (ray casting). Acepta poligonal abierta o cerrada.
export function pointInRing(px: number, pz: number, ring: readonly Point2D[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x
    const zi = ring[i].z
    const xj = ring[j].x
    const zj = ring[j].z
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}