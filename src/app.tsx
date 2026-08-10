import { KeyboardControls } from '@react-three/drei'
import { Scene } from './game/components/scene/Scene'
import { HousingUI } from './game/components/housing/HousingUI'
import { LoadingBadge } from './game/components/housing/LoadingBadge'
import { keyMap } from './game/keymap'

export function App() {
  return (
    <KeyboardControls map={keyMap}>
      <Scene />
      <HousingUI />
      <LoadingBadge />
    </KeyboardControls>
  )
}
