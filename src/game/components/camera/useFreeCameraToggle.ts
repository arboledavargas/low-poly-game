// game/components/camera/useFreeCameraToggle.ts
import { useEffect } from 'react'
import { cameraState } from '../../store/cameraState'

export function useFreeCameraToggle() {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Tab') return
      event.preventDefault() // Tab por defecto cambia el foco del navegador
      cameraState.freeCamera = !cameraState.freeCamera
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
