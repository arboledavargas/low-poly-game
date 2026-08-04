// game/components/floor/terrainColorRamp.ts
import * as THREE from 'three'

// Rampa hipsométrica: valles (verde oscuro) -> laderas (verde/ocre) -> alturas (marrón/gris rocoso)
const STOPS: Array<[number, THREE.Color]> = [
  [0.0, new THREE.Color('#1f4d2e')],
  [0.3, new THREE.Color('#4c7f3f')],
  [0.55, new THREE.Color('#a68a3e')],
  [0.75, new THREE.Color('#8b6242')],
  [1.0, new THREE.Color('#9a9a9a')],
]

const tmp = new THREE.Color()

// t: altura normalizada 0..1
export function colorForHeight(t: number, out: THREE.Color): THREE.Color {
  t = THREE.MathUtils.clamp(t, 0, 1)

  for (let i = 0; i < STOPS.length - 1; i++) {
    const [t0, c0] = STOPS[i]
    const [t1, c1] = STOPS[i + 1]
    if (t >= t0 && t <= t1) {
      const localT = (t - t0) / (t1 - t0)
      return out.copy(c0).lerp(tmp.copy(c1), localT)
    }
  }

  return out.copy(STOPS[STOPS.length - 1][1])
}
