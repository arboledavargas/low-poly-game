// services/housing/housingBlockGenerator.ts
// Director del servicio de Parcelación. Encadena el pipeline Perímetro y Extrusión:
//   Fase 1 (avanzada, opcional)  AnchorResolver       — resta de macro-lotes (anclas)
//   Fase 1:                      FrontResolver        — identificación de frentes
//   Fase 2:                      PerimeterSubdivider  — subdivisión 1D con varianza
//   Fase 5:                      CornerResolver       — wrap / chamfer / split
//   Fase 1 (auto):               LotMerger            — fusión en macro-lote
//   Fase 3-4:                    DepthResolver + LotExtruder — extrusión al interior
//   + transformación de orientación y metadata (realCoverage, avgArea).

import { area, centroid, rotate } from './geometry.ts'
import { carveOverlaps } from './jsts.ts'
import { AnchorResolver } from './anchorResolver.ts'
import { FrontResolver } from './frontResolver.ts'
import { PerimeterSubdivider } from './perimeterSubdivider.ts'
import { CornerResolver } from './cornerResolver.ts'
import { LotMerger } from './lotMerger.ts'
import { DepthResolver } from './depthResolver.ts'
import { LotExtruder } from './lotExtruder.ts'
import { SeededRandom } from './seededRandom.ts'
import type {
  CornerHandling,
  GeneratedLot,
  HousingBlockMetadata,
  HousingBlockOptions,
  HousingBlockResult,
  InternalLayout,
  LotShape,
  MergeLocation,
  Polygon,
  ResidualFace,
  StreetEdges,
  SubdivSegment,
} from './types.ts'

export interface NormalizedHousingOptions {
  count: number
  gap: number
  margin: number
  widthVariance: number
  depthVariance: number
  internalLayout: InternalLayout
  streetEdges: StreetEdges
  cornerHandling: CornerHandling
  orientation: number | 'auto'
  shape: LotShape
  seed: number | null
  anchors: Polygon[]
  mergeRatio: number
  mergeLocation: MergeLocation
}

export class HousingBlockGenerator {
  generate(parcelPolygon: Polygon, options: HousingBlockOptions): HousingBlockResult {
    const opts = normalizeOptions(options)
    const rng = new SeededRandom(opts.seed)

    // Fase 1 (avanzada opcional): anclas → Polígono Residual.
    const faces = new AnchorResolver().apply(parcelPolygon, opts.anchors)

    // Fases 1-2: frentes y subdivisión con varianza.
    const fronts = new FrontResolver().resolve(faces, opts.streetEdges)
    const subdivider = new PerimeterSubdivider()
    let segments = subdivider.subdivide(faces, fronts, opts.count, rng, opts.widthVariance)

    // Fase 5: esquinas.
    segments = new CornerResolver().apply(segments, faces, opts.cornerHandling)

    // Fase 1 (modo automático): fusiona un grupo contiguo en un macro-lote.
    if (opts.mergeRatio > 0) {
      const merger = new LotMerger()
      segments = merger.merge(segments, opts.mergeRatio, opts.mergeLocation, rng)
    }

    // Fases 3-4: profundidad por layout (rayo al interior del área construible).
    const depthResolver = new DepthResolver(faces, opts.internalLayout, opts.depthVariance, rng)
    const depths = new Map<SubdivSegment, number>()
    for (const seg of segments) {
      if (seg.macro && seg.members && seg.members.length > 0) {
        // Macro-lote: ocupa "todo el ancho" de la manzana (Span * 0.9).
        const full = depthResolver.fullSpanFor(seg.members[0])
        for (const member of seg.members) depths.set(member, full * 0.9)
      } else {
        depths.set(seg, depthResolver.depthFor(seg))
      }
    }

    // Extrusión a cuadriláteros.
    const extruder = new LotExtruder()
    let lots = extruder.extrude(segments, depths, {
      gap: opts.gap,
      margin: opts.margin,
      shape: opts.shape,
    })

    // Deduplicación: restar solapamientos de esquina entre frentes perpendiculares
    // (mosaico sin pisarse). Re-tipea metadata (macro) por el lote original.
    lots = carveLots(lots)

    // Orientación (rotación global alrededor del centro de masa de la parcela).
    if (typeof opts.orientation === 'number' && opts.orientation !== 0) {
      const anchor = centroid(parcelPolygon)
      const radians = (opts.orientation * Math.PI) / 180
      lots = lots.map((lot) => ({ ...lot, polygon: lot.polygon.map((p) => rotate(p, anchor, radians)) }))
    }

    return { lots, metadata: buildMetadata(lots, faces) }
  }
}

// -------- utilidades del director --------

function normalizeOptions(options: HousingBlockOptions): NormalizedHousingOptions {
  const count = Math.max(1, Math.round(options.count ?? 1))
  if (!Number.isFinite(count)) throw new Error('generateHousingBlock: `count` inválido')
  return {
    count,
    gap: options.gap ?? 0,
    margin: options.margin ?? 0,
    widthVariance: clamp01(options.widthVariance ?? 0.2),
    depthVariance: clamp01(options.depthVariance ?? 0.1),
    internalLayout: options.internalLayout ?? 'backyards',
    streetEdges: options.streetEdges ?? 'auto',
    cornerHandling: options.cornerHandling ?? 'wrap',
    orientation: options.orientation ?? 'auto',
    shape: options.shape ?? 'rectangle',
    seed: options.seed ?? null,
    anchors: options.anchors ?? [],
    mergeRatio: clamp01(options.mergeRatio ?? 0),
    mergeLocation: options.mergeLocation ?? 'corner',
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

// Deduplicación de solapamientos: preserva el flag macro de cada lote fuente
// (en orden) y reordena los ids. Descarta trozos degenerados del recorte.
function carveLots(lots: GeneratedLot[]): GeneratedLot[] {
  const carved = carveOverlaps(lots.map((lot) => lot.polygon))
  const out: GeneratedLot[] = []
  let id = 0
  let origin = 0
  for (const poly of carved) {
    const areaM2 = area(poly)
    if (poly.length < 4 || areaM2 < 1) continue
    const source = lots[Math.min(origin, lots.length - 1)]
    out.push({
      id: id++,
      polygon: poly,
      width: source.width,
      depth: source.depth,
      area: areaM2,
      macro: source.macro,
    })
    origin++
  }
  return out
}

function buildMetadata(lots: GeneratedLot[], faces: ResidualFace[]): HousingBlockMetadata {
  const totalArea = lots.reduce((sum, lot) => sum + lot.area, 0)
  let netArea = 0
  for (const face of faces) {
    netArea += area(face.shell)
    for (const hole of face.holes) netArea -= area(hole)
  }
  return {
    realCoverage: netArea > 0 ? clamp01(totalArea / netArea) : 0,
    actualCount: lots.length,
    avgArea: lots.length > 0 ? totalArea / lots.length : 0,
  }
}