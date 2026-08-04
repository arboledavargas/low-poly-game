// game/components/camera/useThirdPersonCamera.ts
import { useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { playerState } from '../../store/playerState'
import { cameraState } from '../../store/cameraState'

const DISTANCE = 20      // qué tan lejos detrás del jugador
const HEIGHT = 11         // altura de la cámara sobre el jugador
const LOOK_HEIGHT = 0.8  // a qué altura del jugador apunta la mirada (no al piso)
const LOOK_AHEAD = 4     // cuánto adelante del jugador (en su dirección de mirada) apunta la cámara —
                         // así el jugador no queda muerto-centro, se ve más de lo que tiene adelante

// Más BAJO = más "peso"/inercia (tarda más en alcanzar el objetivo)
// Más ALTO = más rígido/inmediato
const ROTATION_DAMPING = 2.5      // ajuste normal, para cambios de dirección "en serio"
const ROTATION_DAMPING_SLOW = 0.5 // ajuste lento, para giros chicos dentro del threshold
const POSITION_DAMPING = 4        // qué tan rápido la posición alcanza el punto deseado
const LOOKAT_DAMPING = 6          // el punto de mira puede ser un poco más ágil que el cuerpo de la cámara

// Por debajo de esto, la cámara sigue la rotación del cuerpo pero MUY lento (ROTATION_DAMPING_SLOW).
// Por encima, se considera un cambio de dirección real y ajusta al ritmo normal (ROTATION_DAMPING)
const ANGLE_THRESHOLD = THREE.MathUtils.degToRad(90)

export function useThirdPersonCamera() {
  const { camera } = useThree()
  const smoothedAngle = useRef(0)
  const smoothedLookAt = useRef(new THREE.Vector3())
  const desiredPos = useRef(new THREE.Vector3())

  useFrame((_, delta) => {
    // con la cámara libre activa (Tab), OrbitControls maneja la cámara — no pisarla
    if (cameraState.freeCamera) return

    // 1. El ángulo de la cámara siempre persigue al ángulo real del jugador, pero a
    //    distinta velocidad según qué tan lejos está: dentro del threshold, lento
    //    (casi no se nota); superado el threshold, al ritmo normal de siempre.
    const diff = angleDiff(smoothedAngle.current, playerState.facingAngle)
    const damping = Math.abs(diff) > ANGLE_THRESHOLD ? ROTATION_DAMPING : ROTATION_DAMPING_SLOW

    smoothedAngle.current = lerpAngle(
      smoothedAngle.current,
      playerState.facingAngle,
      1 - Math.exp(-damping * delta)
    )

    // 2. Con el ángulo YA suavizado, calculamos dónde "debería" estar la cámara: detrás del jugador
    const forwardX = Math.sin(smoothedAngle.current)
    const forwardZ = Math.cos(smoothedAngle.current)

    desiredPos.current.set(
      playerState.position.x - forwardX * DISTANCE,
      playerState.position.y + HEIGHT,
      playerState.position.z - forwardZ * DISTANCE
    )

    // 3. La POSICIÓN de la cámara persigue ese punto deseado con su propio damping
    //    (independiente del framerate — THREE.MathUtils.damp ya hace ese cálculo por vos)
    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPos.current.x, POSITION_DAMPING, delta)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPos.current.y, POSITION_DAMPING, delta)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPos.current.z, POSITION_DAMPING, delta)

    // 4. El punto al que mira también se suaviza — evita que la mirada "salte" junto con el cuerpo.
    //    Además se desplaza hacia adelante en la dirección de mirada: el jugador queda corrido
    //    del centro, mostrando más de lo que tiene por delante (no es el foco absoluto de la escena).
    const targetX = playerState.position.x + forwardX * LOOK_AHEAD
    const targetZ = playerState.position.z + forwardZ * LOOK_AHEAD

    smoothedLookAt.current.x = THREE.MathUtils.damp(smoothedLookAt.current.x, targetX, LOOKAT_DAMPING, delta)
    smoothedLookAt.current.y = THREE.MathUtils.damp(smoothedLookAt.current.y, playerState.position.y + LOOK_HEIGHT, LOOKAT_DAMPING, delta)
    smoothedLookAt.current.z = THREE.MathUtils.damp(smoothedLookAt.current.z, targetZ, LOOKAT_DAMPING, delta)

    camera.lookAt(smoothedLookAt.current)
  })
}

// Diferencia angular normalizada al rango [-PI, PI] — el camino más corto entre dos ángulos
function angleDiff(from: number, to: number): number {
  let diff = to - from
  diff = ((diff + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

function lerpAngle(from: number, to: number, t: number): number {
  return from + angleDiff(from, to) * t
}
