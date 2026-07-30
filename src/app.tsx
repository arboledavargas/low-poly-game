import { KeyboardControls } from '@react-three/drei'
import { Scene } from './game/components/scene/Scene'
import { keyMap } from './game/keymap'

export function App() {
  return (
    <KeyboardControls map={keyMap}>
      <Scene />
    </KeyboardControls>
  )
}
