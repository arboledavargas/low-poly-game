import * as THREE from 'three'
import { PerspectiveCamera } from '@react-three/drei'
import { useThirdPersonCamera } from './useThirdPersonCamera'

const INITIAL_POSITION = new THREE.Vector3(0, 3, 6)

export function Camera() {
  useThirdPersonCamera()

  return (
    <PerspectiveCamera
      makeDefault
      position={INITIAL_POSITION}
      fov={50}
      near={0.1}
      far={1000}
    />
  )
}
