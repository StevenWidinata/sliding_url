// Physically lit materials for the foyer: carved marble, brass, plaster and wood that answer to the
// room's real lights (the moon through the windows, the chandeliers, the television).
// The hall's materials are unlit, so the renderer has no tone mapping; these bring their own.
import * as THREE from 'three'

const FILMIC = /* glsl */ `
  gl_FragColor.rgb = clamp((gl_FragColor.rgb * (2.51 * gl_FragColor.rgb + 0.03)) / (gl_FragColor.rgb * (2.43 * gl_FragColor.rgb + 0.59) + 0.14), 0.0, 1.0);
`

let grain = null
/** Tiling soft noise, shared by the marble's veins and the sky. */
export function noiseTexture(size = 256) {
  if (grain) return grain
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const ease = (t) => t * t * (3 - 2 * t)
  const out = new Float32Array(size * size)
  for (let cells = 8, amp = 0.5; cells <= 64; cells *= 2, amp *= 0.5) {
    const grid = Array.from({ length: cells * cells }, rnd)
    const at = (a, b) => grid[(b % cells) * cells + (a % cells)]
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells, gy = (y / size) * cells
        const ix = Math.floor(gx), iy = Math.floor(gy)
        const fx = ease(gx - ix), fy = ease(gy - iy)
        out[y * size + x] += amp * ((at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy)
      }
    }
  }
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < out.length; i++) data.fill(Math.min(255, (out[i] / 0.94) * 255), i * 4, i * 4 + 4)
  grain = new THREE.DataTexture(data, size, size)
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.magFilter = THREE.LinearFilter
  grain.minFilter = THREE.LinearMipmapLinearFilter
  grain.generateMipmaps = true
  grain.needsUpdate = true
  return grain
}

/** @param veins 0..1, how strongly grey veins run through the stone (0 leaves the material plain) */
export function lit(params, veins = 0) {
  return dress(new THREE.MeshStandardMaterial({ fog: false, ...params }), veins)
}

/** The same without reflections, for the big matte surfaces: much cheaper per pixel. */
export function matte(params, veins = 0) {
  return dress(new THREE.MeshLambertMaterial({ fog: false, ...params }), veins)
}

function dress(m, veins) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', FILMIC)
    if (!veins) return
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.uniforms.grainMap = { value: noiseTexture() }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nuniform sampler2D grainMap;').replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
      {
        vec2 q = vec2(vStone.x + vStone.z * 0.83, vStone.y * 0.62 + vStone.z * 0.37);
        float cloud = texture2D(grainMap, q * 0.21).r;
        float line = 1.0 - smoothstep(0.0, 0.032, abs(texture2D(grainMap, q * 0.13 + cloud * 0.11).r - 0.5));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.63, 0.68), line * cloud * ${veins.toFixed(2)});
        diffuseColor.rgb *= 0.88 + 0.2 * cloud;
      }`,
    )
  }
  m.customProgramCacheKey = () => `${m.type}-${veins}`
  return m
}

/** What polished surfaces see: a dark room, tall blue windows, warm candlelight above, the lit doorway. */
export function roomEnvironment(renderer) {
  const s = new THREE.Scene()
  s.background = new THREE.Color(0x07090f)
  const lamp = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  lamp(0x6d92d6, 2.2, 3, 6, -6, 1.5, -5)
  lamp(0x6d92d6, 1.2, 3, 3, 6, 3, -5)
  lamp(0x4a6cad, 0.7, 12, 12, 0, 9, 0)
  lamp(0xffc88a, 14, 1.1, 1.1, -3.5, 6, 0.5)
  lamp(0xffc88a, 14, 1.1, 1.1, 4.5, 6, 0.5)
  lamp(0xffe7c4, 2.4, 3, 4, 0, 0, -7)
  lamp(0xffd2a0, 2.1, 9, 2.2, 0, 3.2, 8)
  lamp(0xffe2c0, 0.5, 12, 5, 0, -1, 9)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const rt = pmrem.fromScene(s, 0.02)
  pmrem.dispose()
  s.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  return rt.texture
}
