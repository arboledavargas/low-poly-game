// services/geometry/crossingExtracter.ts
// Extracción de cruces: agrupa los segmentos de calle por NODO compartido. Un nodo
// con ≥2 tramos incidentes y con al menos un GIRO REAL (no una continuación recta)
// es un cruce. Cada cruce lleva su POLÍGONO de empalme: la unión de los buffers de
// sus tramos recortada a un disco alrededor del nodo —la "gorra" que un pintor de
// cruces (CrossingPainter) usa para pintar la superficie y anclar los pasos de cebra.
//
// Obra pura sobre StreetSegment[] (in → cruces out). Un callejón sin salida (grado 1)
// no es cruce; dos tramos casi colineales que se heredan (una calle que debió
// partirse en el nodo) tampoco.

import { robustBuffer, robustIntersection, robustUnion, ringToPolygon, geometryFactory, toCoordinate } from './jsts.ts'
import { polygonToPoints } from './jsts.ts'
import type { Crossing, Point2D, StreetSegment } from './types.ts'

// Dos tramos casi rectos que se unen forman una continuación, no un cruce.
const STRAIGHT_DEG = 165

// Sobrecubrimiento del disco que recorta la gorra: medio ancho de la vía más ancha +
// este margen, para que la gorra tape el solape de las esquinas bufereadas.
const CAP_MARGIN = 0.5

export class CrossingExtracter {
  extract(segments: readonly StreetSegment[]): Crossing[] {
    const grouped = new Map<string, { node: Point2D; legs: { id: string; into: Point2D; width: number; polygon: readonly Point2D[] }[] }>()

    // 1) Agrupar tramos por nodo extremo (from y to), con su geometría y ancho.
    for (const seg of segments) {
      if (seg.centerline.length < 2) continue // sin geometría utilizable: no aporta
      for (const nodeId of [seg.fromNode, seg.toNode]) {
        const { node, into } = inwardDirectionAt(seg, nodeId)
        const leg = { id: seg.id, into, width: seg.width, polygon: seg.polygon }
        const g = grouped.get(nodeId)
        if (g) g.legs.push(leg)
        else grouped.set(nodeId, { node, legs: [leg] })
      }
    }

    // 2) Filtrar cruces reales y construir su gorra.
    const crossings: Crossing[] = []
    for (const [nodeId, g] of grouped) {
      if (g.legs.length < 2) continue // grado 1: callejón sin salida, no es cruce

      // ¿Hay un giro real entre algún par de tramos? Si todos son casi colineales es
      // una continuación recta y no se pinta cruce.
      let hasTurn = false
      for (let i = 0; i < g.legs.length && !hasTurn; i++) {
        for (let j = i + 1; j < g.legs.length; j++) {
          if (angleBetweenDeg(g.legs[i].into, g.legs[j].into) < STRAIGHT_DEG) {
            hasTurn = true
            break
          }
        }
      }
      if (!hasTurn) continue

      const polygon = buildCap(g.node, g.legs)
      if (polygon.length === 0) continue // unión fallida / área vacía: no publicar

      crossings.push({ nodeId, center: g.node, legIds: g.legs.map((leg) => leg.id), polygon })
    }
    return crossings
  }
}

// Gorra del cruce: unión robusta de los buffers incidentes ∩ disco alrededor del nodo.
function buildCap(node: Point2D, legs: { width: number; polygon: readonly Point2D[] }[]): Point2D[] {
  const maxWidth = Math.max(...legs.map((leg) => leg.width))
  const radius = maxWidth / 2 + CAP_MARGIN

  const union = robustUnion(legs.map((leg) => ringToPolygon(leg.polygon)))
  const disk = robustBuffer(geometryFactory.createPoint(toCoordinate(node)), radius)
  const cap = robustIntersection(union, disk)
  if (cap.getArea() < 0.5) return [] // gorra demasiado pequeña para ser útil

  return polygonToPoints(cap)
}

// Dirección unitaria "hacia el nodo" del segmento y la posición del nodo. Si el nodo
// es el extremo `to`, la dirección sale del punto anterior del eje hacia el final.
function inwardDirectionAt(seg: StreetSegment, nodeId: string): { node: Point2D; into: Point2D } {
  const line = seg.centerline
  const isTo = seg.toNode === nodeId
  const node = line[isTo ? line.length - 1 : 0]
  const prev = line[isTo ? line.length - 2 : 1]
  const into = { x: node.x - prev.x, z: node.z - prev.z }
  const len = Math.hypot(into.x, into.z) || 1
  return { node, into: { x: into.x / len, z: into.z / len } }
}

// Ángulo (0..180) entre dos direcciones que entran al nodo.
function angleBetweenDeg(a: Point2D, b: Point2D): number {
  const m = Math.hypot(a.x, a.z) * Math.hypot(b.x, b.z) || 1
  const dot = Math.max(-1, Math.min(1, (a.x * b.x + a.z * b.z) / m))
  return (Math.acos(dot) * 180) / Math.PI
}