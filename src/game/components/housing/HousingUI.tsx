// game/components/housing/HousingUI.tsx
// UI de depuración del pipeline de la ciudad (overlay DOM por encima del Canvas 3D).
// Un botón "housing" abre un panel con un <canvas> 2D que dibuja en primer plano los
// polígonos de los DOS sistemas en su posición real (X/Z del mundo):
//   - Cuadras (blockExtracter)      → trazo NEGRO
//   - Casas/lotes (HousingArchitect) → trazo AZUL (+ fill tenue)
// Repinta reactivo vía snapshot del blackboard.

import { useEffect, useRef, useState } from 'react'
import { useSnapshot } from 'valtio'
import { cityBlackboard } from '../../../services/city/index.ts'
import type { Point2D } from '../../../services/geometry/types.ts'

// Colores del debug: calles grises, cuadras negras, casas azules.
const STREET_COLOR = '#888888'
const STREET_FILL = 'rgba(120,120,120,0.55)'
const BLOCK_COLOR = '#111111'
const BLOCK_FILL = 'rgba(0,0,0,0.04)'
const LOT_COLOR = '#1f6fd6'
const LOT_FILL = 'rgba(31,111,214,0.15)'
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

// "Posición correcta": encaja todos los polígonos (cuadras + casas) en el <canvas>.
// Devuelve una transformación: mundo (x, z) → px (x, y). y usa -z (mismo espejo que la
// escena 3D para que la vista coincida con un top-view del juego).
function fitScale(polygons: ReadonlyArray<readonly Point2D[]>, w: number, h: number, pad: number) {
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

export function HousingUI() {
  const [open, setOpen] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { blocks, lots, streetSegments } = useSnapshot(cityBlackboard)

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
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

    const t = fitScale(polys, w, h, 24)

    // Casas encima de cuadras: como los lotes están inscritos en su cuadra, dibujamos
    // primero los cuadras (negro) y después las casas (azul) para que se lean. Las
    // calles (segmentos bufereados de StreetArchitect) van de fondo.
    for (const seg of streetSegments) drawPolygon(ctx, seg.polygon, t, STREET_COLOR, STREET_FILL, 1)
    for (const block of blocks) drawPolygon(ctx, block.polygon, t, BLOCK_COLOR, BLOCK_FILL, 2)
    for (const lot of lots) drawPolygon(ctx, lot.polygon, t, LOT_COLOR, LOT_FILL, 1.5)
  }, [open, blocks, lots, streetSegments])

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
            <canvas ref={canvasRef} style={canvasStyle} />
          </div>
        </div>
      )}
    </>
  )
}