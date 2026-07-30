import * as THREE from 'three'

export function createGridTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size

  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f2f2f2'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = '#9a9a9a'
  ctx.lineWidth = 6
  ctx.strokeRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 16
  return texture
}
