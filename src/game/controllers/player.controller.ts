import * as THREE from 'three'
import type { PlayerState } from '../store/playerState'

export type PlayerAction = 'forward' | 'backward' | 'left' | 'right'

export class PlayerController {
  speed = 5
  readonly velocity = new THREE.Vector3()
  private state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  // Recibe una dirección YA resuelta (normalizada, en espacio mundo)
  update(delta: number, direction: THREE.Vector3) {
    this.velocity.copy(direction).multiplyScalar(this.speed)
    this.state.position.addScaledVector(this.velocity, delta)
  }
}
