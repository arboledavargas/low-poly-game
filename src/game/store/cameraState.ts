// game/store/cameraState.ts
import { proxy } from 'valtio'

export const cameraState = proxy({
  freeCamera: false, // true = cámara libre (Tab) para explorar el terreno
})
