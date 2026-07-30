const SUN_POSITION: [number, number, number] = [50, 80, 30]
const SHADOW_AREA = 40

export function Sky() {
  return (
    <>
      <color attach="background" args={['#3d6fd6']} />
      <ambientLight intensity={0.4} />
      <directionalLight
        position={SUN_POSITION

        }
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-camera-left={-SHADOW_AREA}
        shadow-camera-right={SHADOW_AREA}
        shadow-camera-top={SHADOW_AREA}
        shadow-camera-bottom={-SHADOW_AREA}
        shadow-bias={-0.0005}
      />
    </>
  )
}
