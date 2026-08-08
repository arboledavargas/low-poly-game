import { useCallback, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Stats } from '@react-three/drei'
import * as THREE from 'three'
import { Camera } from '../camera/Camera'
import { Floor } from '../floor/Floor'
import { Sky } from '../sky/Sky'
import { Player } from '../player/Player'
import { OSMAreaPreview } from '../osm/OSMAreaPreview'
import { ToonEffects } from '../effects/ToonEffects'

export function Scene() {
  const [outlineTargets, setOutlineTargets] = useState<THREE.Object3D[]>([])

  // identidad estable: si no, cada render de Scene recrea esta función,
  // React desmonta/remonta el ref del <group> en Player, y eso vuelve a
  // llamar setOutlineTargets -> loop de re-render a 60fps
  const handlePlayerGroupReady = useCallback((group: THREE.Group | null) => {
    // el Outline effect solo habilita el layer en el objeto exacto que le pasás
    // (no lo hereda a los hijos), así que hay que darle los meshes reales,
    // no el <group> contenedor que está vacío de geometría
    const meshes: THREE.Object3D[] = []
    group?.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) meshes.push(child)
    })
    setOutlineTargets(meshes)
  }, [])

  return (
    <Canvas
      dpr={1}
      //shadows={{ type: THREE.PCFShadowMap }}
      style={{ width: '100vw', height: '100vh', display: 'block' }}
    >
      <Camera />
      <Sky />
      <Floor />
      <Player onGroupReady={handlePlayerGroupReady} />
      <OSMAreaPreview />
      <Stats />
    </Canvas>
  )
}
      //<ToonEffects selection={outlineTargets} />
