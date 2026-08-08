// game/components/camera/FreeCameraControls.tsx
import { OrbitControls, GizmoHelper, GizmoViewcube } from '@react-three/drei'

// Se monta solo mientras la cámara libre está activa (Tab) — deja orbitar/paniar/zoom
// para poder ver el plano completo, y el gizmo (cubo) para orientarse.
export function FreeCameraControls() {
  return (
    <>
      <OrbitControls makeDefault enableDamping />
      <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
        <GizmoViewcube />
      </GizmoHelper>
    </>
  )
}
