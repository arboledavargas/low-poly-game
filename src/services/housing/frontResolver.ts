// services/housing/frontResolver.ts
// Fase 1 del pipeline — Identificación de Frentes (Las Calles).
// Decide qué bordes del Polígono Residual dan a la calle:
//   - 'auto': asume que todo el perímetro exterior es calle.
//   - number[]: índices de los vértices del polígono que forman el frente de la
//     calle (control manual, útil si la manzana colinda con otro bloque por un lado).
// Los bordes interiores del residual (hoyos de un parqueadero central) siempre son
// frentes: ahí las casas dan su fachada al ancla (Fase 2 de housingBlocks.md).

import { closeRing } from './geometry.ts'
import type { FrontEdge, Polygon, ResidualFace } from './types.ts'

export type StreetEdges = number[] | 'auto'

export class FrontResolver {
  // faces — caras residuales (shell + hoyos) del Polígono Residual.
  // streetEdges — 'auto' o lista de índices de vértices que dan a la calle.
  // Devuelve los frentes en orden de anillo, listos para subdividir.
  resolve(faces: ResidualFace[], streetEdges: StreetEdges): FrontEdge[] {
    const fronts: FrontEdge[] = []
    for (let i = 0; i < faces.length; i++) {
      this.resolveRing(faces[i], i, 0, streetEdges, fronts)
      for (let r = 0; r < faces[i].holes.length; r++) {
        // Los hoyos siempre son frente (el lote mira al ancla central).
        this.resolveRing(faces[i], i, r + 1, 'auto', fronts)
      }
    }
    return fronts
  }

  private resolveRing(
    _face: ResidualFace,
    faceIndex: number,
    ringIndex: number,
    streetEdges: StreetEdges,
    out: FrontEdge[],
  ): void {
    const ring: Polygon = ringIndex === 0 ? _face.shell : _face.holes[ringIndex - 1]
    const closed = closeRing(ring)
    for (let e = 0; e < closed.length - 1; e++) {
      // streetEdges manual solo aplica limpio a la primera cara sin hoyos;
      // si la geometría cambió (anclas), volvemos a 'auto'.
      const manual = streetEdges !== 'auto' && faceIndex === 0 && ringIndex === 0
      if (manual && !streetEdges.includes(e)) continue
      const a = closed[e]
      const b = closed[e + 1]
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      if (length < 1e-6) continue
      out.push({ faceIndex, ringIndex, edgeIndex: e, a, b, length })
    }
  }
}