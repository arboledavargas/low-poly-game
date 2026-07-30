// game/store/playerState.ts
import { proxy, ref } from 'valtio'
import * as THREE from 'three'

export const playerState = proxy({
  position: ref(new THREE.Vector3()), // ref() = Valtio no lo proxifica, mutación nativa
  facingAngle: 0, // ángulo actual hacia donde mira el cuerpo
  health: 100,
  isAlive: true,
})

export type PlayerState = typeof playerState
