// services/geometry/crossingExtracter.ts
// Extracción de cruces: agrupa los segmentos de calle por NODO compartido. Un nodo
// con ≥2 tramos incidentes y con al menos un GIRO REAL (no una continuación recta)
// es un cruce: el objeto sobre el que CrossingPainter pintará el empalme de la
// intersección y los pasos de cebra.
//
// Obra pura sobre StreetSegment[] (in → cruces out). Un "callejón sin salida" (grado
// 1) no es cruce; dos tramos casi colineales que se heredan (una calle que debió
// partirse en el nodo) tampoco.

import type { Crossing, Point2D, StreetSegment } from './types.ts'

// Dos tramos casi rectos que se unen forman una continuación, no un cruce.
const STRAIGHT_DEG = 165

export class CrossingExtracter {
  extract(segments: StreetSegment[]): Crossing[] {
    const grouped = new Map<string, { node: Point2D; legs: { id: string; into: Point2D }[] }>()

    for (const seg of segments) {
      if (seg.centerline.length < 2) continue // sin geometría utilizables: no aporta
      for (const nodeId of [seg.fromNode, seg.toNode]) {
        const { node, into } = inwardDirectionAt(seg, nodeId)
        const g = grouped.get(nodeId)
        if (g) {
          g.legs.push({ id: seg.id, into })
        } else {
          grouped.set(nodeId, { node, legs: [{ id: seg.id, into }] })
        }
      }
    }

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

      crossings.push({ nodeId, center: g.node, legIds: g.legs.map((leg) => leg.id) })
    }
    return crossings
  }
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