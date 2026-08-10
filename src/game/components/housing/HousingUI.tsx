// game/components/housing/HousingUI.tsx
// UI de depuración del pipeline de la ciudad (overlay DOM por encima del Canvas 3D).
// Un botón "housing" abre un panel con un <canvas> 2D que dibuja en primer plano los
// polígonos de los DOS sistemas en su posición real (X/Z del mundo):
//   - Calles (StreetArchitect)        → relleno GRIS
//   - Cuadras (blockExtracter)        → trazo NEGRO
//   - Aceras (SidewalkArchitect)      → franja VERDE (bloque − neto)
//   - Casas/lotes (HousingArchitect)  → trazo AZUL (+ fill tenue)
// La vista se puede mover: ARRASTRAR para panear y RUEDA para hacer zoom anclado al
// cursor (la ciudad crece y hace falta inspeccionar zonas puntuales). El fit inicial
// encaja todo; la vista queda en el estado del usuario hasta reabrir el panel.
// Repinta reactivo vía snapshot del blackboard.

import { useEffect, useRef, useState } from 'react'
import { useSnapshot } from 'valtio'
import { cityBlackboard } from '../../../services/city/index.ts'
import type { Point2D } from '../../../services/geometry/types.ts'

// Transformación de vista: mundo (x, z) → px (x, y). y = oy - z*scale (espejo -z).
interface View {
  scale: number
  ox: number
  oy: number
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const MIN_SCALE = 1e-5
const MAX_SCALE = 1e5
const FIT_PAD = 24

// Colores del debug: calles grises, cuadras negras, casas azules.
const STREET_COLOR = '#888888'
const STREET_FILL = 'rgba(120,120,120,0.55)'
const BLOCK_COLOR = '#111111'
const BLOCK_FILL = 'rgba(0,0,0,0.04)'
const LOT_COLOR = '#1f6fd6'
const LOT_FILL = 'rgba(31,111,214,0.15)'
// Aceras: verde. La franja de acera es la zona del bloque que ya no es construible.
const SIDEWALK_FILL = 'rgba(21,180,80,0.5)'
const BG = '#ffffff'

const Btn = {
  position: 'fixed',
  top: '16px',
  right: '16px',
  zIndex: 30,
  padding: '8px 14px',
  border: 'none',
  borderRadius: '6px',
  background: '#111',
  color: '#eee',
  fontSize: '14px',
  cursor: 'pointer',
  opacity: 0.85,
} as const

const overlay = {
  position: 'fixed',
  inset: '0',
  zIndex: 40,
  background: '#000c',
  display: 'flex',
  flexDirection: 'column',
  padding: '20px',
  boxSizing: 'border-box',
  color: '#eee',
  fontFamily: 'system-ui, sans-serif',
} as const

const header = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '12px',
} as const

const title = {
  margin: 0,
  fontSize: '18px',
  fontWeight: 600,
} as const

const closeBtn = {
  background: 'transparent',
  border: '1px solid #555',
  color: '#eee',
  borderRadius: '6px',
  padding: '4px 10px',
  cursor: 'pointer',
} as const

const canvasWrap = {
  flex: 1,
  minHeight: 0,
  background: BG,
  borderRadius: '8px',
  overflow: 'hidden',
  position: 'relative',
} as const

const canvasStyle = {
  width: '100%',
  height: '100%',
  display: 'block',
} as const

const zoomBtn = {
  width: '32px',
  height: '32px',
  border: '1px solid #555',
  borderRadius: '6px',
  background: '#fff',
  color: '#222',
  fontSize: '18px',
  lineHeight: 1,
  cursor: 'pointer',
} as const

// "Posición correcta": encaja todos los polígonos (cuadras + casas) en el <canvas>.
// Devuelve una transformación: mundo (x, z) → px (x, y). y usa -z (mismo espejo que la
// escena 3D para que la vista coincida con un top-view del juego).
function fitScale(polygons: ReadonlyArray<readonly Point2D[]>, w: number, h: number, pad: number): View {
  let minX = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxZ = -Infinity
  for (const poly of polygons) {
    for (const p of poly) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.z < minZ) minZ = p.z
      if (p.z > maxZ) maxZ = p.z
    }
  }
  const spanX = maxX - minX || 1
  const spanY = maxZ - minZ || 1
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY)
  const ox = (w - spanX * scale) / 2 - minX * scale
  const oy = (h - spanY * scale) / 2 + maxZ * scale // centra; luego y = oy - z*scale
  return { scale, ox, oy }
}

function drawPolygon(ctx: CanvasRenderingContext2D, points: readonly Point2D[], t: { scale: number; ox: number; oy: number }, stroke: string, fill: string, lw: number) {
  if (points.length < 2) return
  ctx.beginPath()
  const p0 = points[0]
  ctx.moveTo(p0.x * t.scale + t.ox, t.oy - p0.z * t.scale)
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    ctx.lineTo(p.x * t.scale + t.ox, t.oy - p.z * t.scale)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = lw
  ctx.strokeStyle = stroke
  ctx.stroke()
}

// Busca el bloque crudo de una acera por blockId (para reconstruir la franja).
function blockBy(blocks: ReadonlyArray<{ blockId: string; polygon: readonly Point2D[] }>, blockId: string) {
  return blocks.find((b) => b.blockId === blockId)
}

export function HousingUI() {
  const [open, setOpen] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const { blocks, lots, streetSegments, sidewalks } = useSnapshot(cityBlackboard)

  // Vista actual (transform país→px). null = aún sin fit inicial (se calcula al dibujar).
  const [view, setView] = useState<View | null>(null)
  const viewRef = useRef<View | null>(null)
  viewRef.current = view
  // Punto de anclaje del arrastre (px del canvas) + vista al iniciar el drag.
  const dragRef = useRef<{ px: number; py: number; view: View } | null>(null)

  const draw = (canvas: HTMLCanvasElement, t: View) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = Math.max(1, Math.floor(rect.width * dpr))
    canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const w = rect.width
    const h = rect.height

    ctx.fillStyle = BG
    ctx.fillRect(0, 0, w, h)

    const polys: ReadonlyArray<readonly Point2D[]> = [
      ...streetSegments.map((s) => s.polygon),
      ...blocks.map((b) => b.polygon),
      ...lots.map((l) => l.polygon),
    ]
    if (polys.length === 0) {
      ctx.fillStyle = '#999'
      ctx.font = '15px system-ui, sans-serif'
      ctx.fillText('Sin datos aún… (esperando block:generated / block:parceled)', 16, h / 2)
      return
    }

    if (t.scale <= 0) return

    // Casas encima de cuadras: como los lotes están inscritos en su cuadra, dibujamos
    // primero los cuadras (negro) y después las casas (azul) para que se lean. Las
    // calles (segmentos bufereados de StreetArchitect) van de fondo. Las aceras se
    // pintan como la FRANJA verde = bloque original − neto (ver capa de aceras).
    for (const seg of streetSegments) drawPolygon(ctx, seg.polygon, t, STREET_COLOR, STREET_FILL, 1)
    for (const block of blocks) drawPolygon(ctx, block.polygon, t, BLOCK_COLOR, BLOCK_FILL, 2)

    // Aceras (verde): por ser la franja bloque−neto, relleno el bloque con verde y
    // repinto el interior (buildable) con el fill de las cuadras, dejando visible sólo
    // la orla de acera. El interior queda como antes para que las casas se lean encima.
    for (const sw of sidewalks) {
      const block = blockBy(blocks, sw.blockId)
      if (!block) continue
      drawPolygon(ctx, block.polygon, t, 'transparent', SIDEWALK_FILL, 0)
      drawPolygon(ctx, sw.buildablePolygon, t, BLOCK_COLOR, BLOCK_FILL, 2)
    }

    for (const lot of lots) drawPolygon(ctx, lot.polygon, t, LOT_COLOR, LOT_FILL, 1.5)
  }

  // Redibujar cada vez que cambian datos o vista (o al abrir, con fit automático).
  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return

    const polys: ReadonlyArray<readonly Point2D[]> = [
      ...streetSegments.map((s) => s.polygon),
      ...blocks.map((b) => b.polygon),
      ...lots.map((l) => l.polygon),
    ]
    if (polys.length === 0) return

    if (!view) {
      const rect = canvas.getBoundingClientRect()
      const t = fitScale(polys, rect.width, rect.height, FIT_PAD)
      setView(t)
      draw(canvas, t)
    } else {
      draw(canvas, view)
    }
  }, [open, view, blocks, lots, streetSegments, sidewalks])

  // Wheel zoom anclado al cursor (world point bajo el puntero queda fijo).
  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    const factor = Math.exp(-e.deltaY * 0.0012) // zoom in al subir, out al bajar
    setView((prev) => {
      const base = prev ?? fitScale(
        [...streetSegments.map((s) => s.polygon), ...blocks.map((b) => b.polygon), ...lots.map((l) => l.polygon)],
        rect.width,
        rect.height,
        FIT_PAD,
      )
      // Mantener el punto del mundo bajo el cursor: antes y después deben coincidir.
      const wx = (px - base.ox) / base.scale
      const wz = (base.oy - py) / base.scale
      const scale = clamp(base.scale * factor, MIN_SCALE, MAX_SCALE)
      return { scale, ox: px - wx * scale, oy: py + wz * scale }
    })
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    canvas.setPointerCapture(e.pointerId)
    setDragging(true)
    dragRef.current = { px: e.clientX - rect.left, py: e.clientY - rect.top, view: viewRef.current ?? { scale: 1, ox: 0, oy: 0 } }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const dx = e.clientX - rect.left - drag.px
    const dy = e.clientY - rect.top - drag.py
    setView({ scale: drag.view.scale, ox: drag.view.ox + dx, oy: drag.view.oy + dy })
  }

  const stopDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null
    setDragging(false)
    const canvas = canvasRef.current
    canvas?.releasePointerCapture(e.pointerId)
  }

  // Ajuste de zoom por botón (centro del canvas): coeficiente fijo por paso.
  const zoomBy = (factor: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const cx = rect.width / 2
    const cy = rect.height / 2
    setView((prev) => {
      const base = prev ?? fitScale(
        [...streetSegments.map((s) => s.polygon), ...blocks.map((b) => b.polygon), ...lots.map((l) => l.polygon)],
        rect.width,
        rect.height,
        FIT_PAD,
      )
      const scale = clamp(base.scale * factor, MIN_SCALE, MAX_SCALE)
      return { scale, ox: cx - (cx - base.ox) * (scale / base.scale), oy: cy - (cy - base.oy) * (scale / base.scale) }
    })
  }

  // ESC cierra la información (además del botón "Cerrar").
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button style={Btn} onClick={() => setOpen(true)}>
        housing
      </button>

      {open && (
        <div style={overlay}>
          <div style={header}>
            <h1 style={title}>
              housing <span style={{ color: '#999', fontSize: '13px' }}>· {streetSegments.length} tramos · {blocks.length} cuadras · {lots.length} casas</span>
            </h1>
            <button style={closeBtn} onClick={() => setOpen(false)}>
              Cerrar [esc]
            </button>
          </div>
          <div style={canvasWrap}>
            <canvas
              ref={canvasRef}
              style={{ ...canvasStyle, cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
              onWheel={onWheel}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={stopDrag}
              onPointerCancel={stopDrag}
            />
            <div
              style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                alignItems: 'center',
              }}
            >
              <button style={zoomBtn} onClick={() => zoomBy(1.25)} title="Acercar">
                +
              </button>
              <button style={zoomBtn} onClick={() => zoomBy(0.8)} title="Alejar">
                −
              </button>
              <button
                style={{ ...zoomBtn, fontSize: '11px', padding: '2px 6px' }}
                onClick={() => setView(null)}
                title="Encajar todo"
              >
                ⌂
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}