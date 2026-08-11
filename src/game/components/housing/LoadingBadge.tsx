// game/components/housing/LoadingBadge.tsx
// GUI extra: insignia de estado en la esquina inferior derecha sobre el canvas 3D.
// Muestra "Cargando" (con spinner) mientras el proveedor OSM está descargando/armando
// el grafo (cityBlackboard.status === 'loading'), y "Error" cuando la request falla
// (status === 'error'); desaparece al terminar bien (ready) o antes de empezar (idle).

import { useSnapshot } from 'valtio'
import { cityBlackboard } from '../../../services/city/index.ts'

const badge = {
  position: 'fixed',
  bottom: '16px',
  right: '16px',
  zIndex: 30,
  padding: '8px 14px',
  borderRadius: '6px',
  background: '#111c',
  color: '#eee',
  fontSize: '13px',
  fontFamily: 'system-ui, sans-serif',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  backdropFilter: 'blur(4px)',
} as const

const spinner = {
  width: '12px',
  height: '12px',
  borderRadius: '50%',
  border: '2px solid #888',
  borderTopColor: '#eee',
  animation: 'spin 0.8s linear infinite',
} as const

export function LoadingBadge() {
  const { status } = useSnapshot(cityBlackboard)
  if (status !== 'loading' && status !== 'error') return null
  if (status === 'error') {
    return (
      <div style={{ ...badge, background: '#4a111cee', color: '#ffb4c1' }}>
        Error al cargar la ciudad
      </div>
    )
  }
  return (
    <div style={badge}>
      <span style={spinner} />
      Cargando
    </div>
  )
}