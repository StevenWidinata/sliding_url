// The polished floors: three's Reflector, made cheaper for scenes that are mostly mirror and little change.
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

// The reflection is stored the way the screen stores colour (see below), so it's decoded when it's read.
const base = Reflector.ReflectorShader
const SHADER = {
  ...base,
  fragmentShader: base.fragmentShader.replace('texture2DProj( tDiffuse, vUv );', 'sRGBTransferEOTF( texture2DProj( tDiffuse, vUv ) );'),
}

let busy = false // a mirror is being drawn: any other mirror it can see keeps the picture it has

/**
 * A Reflector that redraws at most every other frame, and no more than about 40 times a second on fast
 * screens. `mirror.every` raises the number of frames between redraws.
 */
export function createMirror(geometry, options) {
  const mirror = new Reflector(geometry, { multisample: 0, shader: SHADER, ...options })

  // three compiles every material twice when a target's colour format differs from the screen's, and looks
  // its shaders up again at each switch between the two. This has the target take the screen's format.
  const target = mirror.getRenderTarget()
  target.isXRRenderTarget = true // the only way to give a target its own output colour space
  target.texture.colorSpace = THREE.SRGBColorSpace
  target.texture.type = THREE.UnsignedByteType
  target.texture.internalFormat = 'RGBA8' // plain bytes: the shaders do the encoding

  const draw = mirror.onBeforeRender
  let frames = Infinity
  let last = 0
  mirror.every = 2
  mirror.onBeforeRender = function (...args) {
    if (busy) return
    const now = performance.now()
    if (++frames < mirror.every || now - last < 24) return
    frames = 0
    last = now
    busy = true
    draw.apply(this, args)
    busy = false
  }
  return mirror
}
