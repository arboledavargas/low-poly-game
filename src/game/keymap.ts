import type { KeyboardControlsEntry } from '@react-three/drei'
import type { PlayerAction } from './controllers/player.controller'

export const keyMap: KeyboardControlsEntry<PlayerAction>[] = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'left', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'right', keys: ['ArrowRight', 'KeyD'] },
]
