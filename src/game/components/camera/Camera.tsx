import { useSnapshot } from 'valtio'
import * as THREE from 'three'
import { PerspectiveCamera } from '@react-three/drei'
import { useThirdPersonCamera } from './useThirdPersonCamera'
import { useFreeCameraToggle } from './useFreeCameraToggle'
import { FreeCameraControls } from './FreeCameraControls'
import { cameraState } from '../../store/cameraState'

const INITIAL_POSITION = new THREE.Vector3(0, 3, 6)

export function Camera() {
  useThirdPersonCamera()
  useFreeCameraToggle()
  const { freeCamera } = useSnapshot(cameraState)

  return (
    <>
      <PerspectiveCamera
        makeDefault
        position={INITIAL_POSITION}
        fov={50}
        near={0.1}
        far={100000}
      />
      {freeCamera && <FreeCameraControls />}
    </>
  )
}
