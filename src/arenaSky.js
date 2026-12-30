// The Arena's sky: the desk of a pixel computer with the gravity switched off. Folders and stickers
// are solid blocks of pixels that float, bump into each other and can be thrown; the word "arena" is
// written in the air with a rocket circling it; a small planet turns along the bottom edge.
// One world unit is one CSS pixel at z = 0, so the page can lay its buttons and labels over it.
import * as THREE from 'three'
import { C, toneOf, sprite, folderBack, folderFront, FOLDER, WORD, layout } from './arenaArt.js'
import { posterSrc } from './posters.js'

const FOV = 30
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const TAU = Math.PI * 2
const INK_SIDE = '#2c3a9c' // the ink outline is lighter on its edges, so thickness reads against the sky

/** A pixel grid as a solid block: `depth` thick, one unit per pixel, centred. */
function voxels(g, depth) {
  const pos = []
  const nor = []
  const col = []
  const c = new THREE.Color()
  const x0 = -g.w / 2
  const y0 = g.h / 2
  const d = depth / 2
  const quad = (a, b, e, f, n, color) => {
    c.set(color)
    for (const p of [a, b, e, a, e, f]) {
      pos.push(...p)
      nor.push(...n)
      col.push(c.r, c.g, c.b)
    }
  }
  const at = (i, j) => g.px[j]?.[i] ?? null
  for (let j = 0; j < g.h; j++) {
    const t = y0 - j
    const b = t - 1
    // faces, joined along each run of one colour
    for (let i = 0; i < g.w; ) {
      const color = at(i, j)
      let e = i + 1
      while (e < g.w && at(e, j) === color) e++
      if (color) {
        const l = x0 + i
        const r = x0 + e
        quad([l, b, d], [r, b, d], [r, t, d], [l, t, d], [0, 0, 1], color)
        quad([r, b, -d], [l, b, -d], [l, t, -d], [r, t, -d], [0, 0, -1], color)
      }
      i = e
    }
    for (let i = 0; i < g.w; i++) {
      const color = at(i, j)
      if (!color) continue
      const side = color === C.k ? INK_SIDE : color
      const l = x0 + i
      const r = l + 1
      if (!at(i - 1, j)) quad([l, b, -d], [l, b, d], [l, t, d], [l, t, -d], [-1, 0, 0], side)
      if (!at(i + 1, j)) quad([r, b, d], [r, b, -d], [r, t, -d], [r, t, d], [1, 0, 0], side)
      if (!at(i, j - 1)) quad([l, t, d], [r, t, d], [r, t, -d], [l, t, -d], [0, 1, 0], side)
      if (!at(i, j + 1)) quad([l, b, -d], [r, b, -d], [r, b, d], [l, b, d], [0, -1, 0], side)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return geo
}

/** The night over the planet, shaded in a few steps of blue with a pixel dither between them. */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { size: { value: new THREE.Vector2() }, ratio: { value: 1 }, rim: { value: new THREE.Vector3() } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec2 size;
      uniform vec3 rim; // the planet: centre x, y and radius
      uniform float ratio;
      float bayer(vec2 p) {
        vec2 a = mod(p, 2.0), b = mod(floor(p / 2.0), 2.0);
        float x = mod(a.x + a.y, 2.0) * 2.0 + a.y, y = mod(b.x + b.y, 2.0) * 2.0 + b.y;
        return (x * 4.0 + y + 0.5) / 16.0;
      }
      void main() {
        vec2 cell = floor(gl_FragCoord.xy / ratio / 4.0);
        vec2 p = cell * 4.0;
        // height above the planet's edge, so the bands curve with it
        float up = clamp((distance(p, rim.xy) - rim.z) / (size.y * 0.95), 0.0, 1.0);
        float v = pow(up, 0.5) * 6.0;
        float i = floor(v) + step(bayer(cell), fract(v));
        vec3 c = vec3(0.036, 0.062, 0.300);
        if (i < 0.5) c = vec3(0.36, 0.53, 1.0);
        else if (i < 1.5) c = vec3(0.130, 0.250, 0.98);
        else if (i < 2.5) c = vec3(0.060, 0.135, 0.84);
        else if (i < 3.5) c = vec3(0.036, 0.086, 0.66);
        else if (i < 4.5) c = vec3(0.022, 0.053, 0.47);
        else if (i < 5.5) c = vec3(0.013, 0.031, 0.31);
        else c = vec3(0.008, 0.018, 0.19);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** The planet's face: the desk's cream, with dithered craters, in big flat pixels. */
function planetTexture() {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = cv.height = S
  const x = cv.getContext('2d')
  x.fillStyle = '#e9e6da'
  x.fillRect(0, 0, S, S)
  let seed = 5
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 170; i++) {
    const a = rnd() * TAU
    const r = S * (0.33 + 0.16 * Math.sqrt(rnd()))
    const cx = Math.round(S / 2 + Math.cos(a) * r)
    const cy = Math.round(S / 2 + Math.sin(a) * r)
    const rad = 2 + Math.floor(rnd() * rnd() * 12)
    for (let j = -rad; j <= rad; j++) {
      for (let k = -rad; k <= rad; k++) {
        const q = k * k + j * j
        if (q > rad * rad) continue
        x.fillStyle = q > (rad - 1.4) ** 2 ? '#bdb7a0' : (k + j) % 2 ? '#d3cebb' : '#dedacb'
        x.fillRect(cx + k, cy + j, 1, 1)
      }
    }
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  t.anisotropy = 4
  return t
}

/** x and y are shares of the screen; on a phone, a share of the width and one of layout()'s free bands. */
const TOYS = [
  { name: 'trophy', label: 'trophy', s: 5, x: 0.1, y: 0.27, phone: [0.11, 'above'], rest: 0.35 },
  { name: 'ufo', label: 'visitor', s: 5, x: 0.9, y: 0.24, phone: [0.89, 'above'], rest: -0.35 },
  { name: 'satellite', label: 'satellite', s: 4.4, x: 0.085, y: 0.63, phone: [0.5, 'above'], rest: 0.4, tip: 0.5 },
  { name: 'gamepad', label: 'gamepad', s: 4.6, x: 0.915, y: 0.67, phone: [0.5, 'below'], rest: -0.4, tip: -0.2 },
  { name: 'coin', label: 'coin', s: 2.6, x: 0.8, y: 0.44, rest: -0.5 },
  { name: 'cursor', label: 'cursor', s: 4, x: 0.2, y: 0.46, rest: 0.3 },
  { name: 'crown', label: 'crown', s: 4, x: 0.93, y: 0.45, rest: -0.3, tip: 0.25 },
]

/**
 * @param host the element the sky fills
 * @param folders [{ works }] one per competition
 * @param onPlace called every frame with (folder index, x, y, scale) so its button can follow it
 * @param tag an element that labels the sticker under the pointer
 * @returns null when WebGL isn't available
 */
export function createArenaSky({ host, folders, tag, reducedMotion, lowPower, sound, onPlace, onLayout }) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  renderer.debug.checkShaderErrors = import.meta.env.DEV // asking the driver for its log stalls the page
  const canvas = renderer.domElement
  canvas.className = 'arena__sky'
  canvas.setAttribute('aria-hidden', 'true')
  host.prepend(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 50, 9000)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb4c1ff, 2.75))
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.5)
  sun.position.set(-0.55, 0.75, 1)
  scene.add(sun)

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true })
  const geos = new Map()
  const block = (name, depth = 5) => {
    if (!geos.has(name)) geos.set(name, voxels(sprite(name), depth))
    return new THREE.Mesh(geos.get(name), solid)
  }

  // ---------- backdrop and stars ----------
  const skyMat = skyMaterial()
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat)
  backdrop.frustumCulled = false
  backdrop.renderOrder = -10
  scene.add(backdrop)

  // square stars at different depths; as the Arena opens they streak past
  const STARS = 170
  const starGeo = new THREE.InstancedBufferGeometry()
  starGeo.setAttribute('position', new THREE.BoxGeometry(1, 1, 1).toNonIndexed().attributes.position)
  const seeds = new Float32Array(STARS * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  starGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4))
  starGeo.instanceCount = STARS
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, warp: { value: 0 }, travel: { value: 0 }, span: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time, warp, travel;
      uniform vec2 span;
      varying float vA;
      void main() {
        float far = mod(seed.z * 3000.0 + travel, 3000.0); // 0 at the back
        vec3 at = vec3((seed.xy - 0.5) * span * 2.6, -3300.0 + far);
        vec3 p = position * (seed.w > 0.86 ? 9.0 : 5.0);
        p.z *= 1.0 + warp * 130.0;
        float twinkle = 0.65 + 0.35 * sin(time * (0.6 + seed.w * 1.6) + seed.x * 40.0);
        vA = smoothstep(0.0, 500.0, far) * mix(twinkle, 1.0, warp);
        gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0);
      }`,
    fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.80, 0.86, 1.0, vA * 0.9); }',
  })
  const stars = new THREE.Mesh(starGeo, starMat)
  stars.frustumCulled = false
  stars.renderOrder = -5
  scene.add(stars)

  // ---------- the word ----------
  const word = new THREE.Group()
  scene.add(word)
  const ink = new THREE.MeshPhongMaterial({ color: 0xf1ead6, specular: 0x3a4478, shininess: 46 })
  const capGeo = new THREE.SphereGeometry(WORD.stroke / 2, 18, 12)
  const SEG = 72
  const strokes = WORD.strokes.map((s) => {
    const v = (i) => new THREE.Vector3(s[i] - WORD.w / 2, WORD.h / 2 - s[i + 1], 0)
    const curve = new THREE.CurvePath()
    for (let i = 2; i < s.length; i += 6) curve.add(new THREE.CubicBezierCurve3(v(i - 2), v(i), v(i + 2), v(i + 4)))
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, WORD.stroke / 2, 14), ink)
    const from = new THREE.Mesh(capGeo, ink)
    const head = new THREE.Mesh(capGeo, ink)
    from.position.copy(curve.getPointAt(0))
    word.add(tube, from, head)
    return { curve, tube, from, head, len: curve.getLength() }
  })
  const totalLen = strokes.reduce((a, s) => a + s.len, 0)
  /** Write the word up to `u` (0..1), stroke after stroke. */
  let written = -1
  function write(u) {
    if (u === written) return
    written = u
    let left = u * totalLen
    for (const s of strokes) {
      const k = clamp(left / s.len, 0, 1)
      left -= s.len
      s.tube.visible = s.from.visible = s.head.visible = k > 0
      if (k <= 0) continue
      const seg = Math.max(1, Math.round(k * SEG))
      s.tube.geometry.setDrawRange(0, seg * 14 * 6)
      s.curve.getPointAt(seg / SEG, s.head.position)
    }
  }

  // the ring around it, and the rocket that flies along it
  const ring = new THREE.Group()
  word.add(ring)
  const RING = WORD.w * 0.63
  const ringGeo = new THREE.TorusGeometry(RING, 1.7, 8, 160)
  ring.add(new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: C.y })))
  ring.rotation.set(1.485, 0.08, 0)
  const rocket = new THREE.Group()
  const rocketBody = block('rocket', 5)
  rocketBody.scale.setScalar(2.9)
  rocket.add(rocketBody)
  word.add(rocket)
  const ahead = new THREE.Vector3()

  // ---------- the planet, with flowers and flags on its edge and two residents ----------
  const planet = new THREE.Group()
  const disc = new THREE.SphereGeometry(1, 96, 48)
  {
    const p = disc.attributes.position
    for (let i = 0; i < p.count; i++) disc.attributes.uv.setXY(i, p.getX(i) / 2 + 0.5, p.getY(i) / 2 + 0.5)
  }
  const ground = new THREE.Mesh(disc, new THREE.MeshLambertMaterial({ map: planetTexture() }))
  planet.add(ground)
  scene.add(planet)
  const props = Array.from({ length: 22 }, (_, i) => {
    const flag = i % 11 === 4
    const m = block(flag ? 'flag' : 'flowers', flag ? 2 : 4)
    m.userData = { a: (i / 22) * TAU + (i % 3) * 0.05, flag }
    planet.add(m)
    return m
  })
  const glass = new THREE.MeshPhongMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.32, specular: 0xffffff, shininess: 120, depthWrite: false })
  const pets = [
    { name: 'cat', at: 0.31, phone: 0.27 },
    { name: 'dog', at: 0.69, phone: 0.73 },
  ].map((p) => {
    const g = new THREE.Group()
    const frames = [block(`${p.name}1`, 5), block(`${p.name}2`, 5)]
    frames[1].visible = false
    // a space helmet: glass with a rim at the neck
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 14), glass)
    helmet.position.set(7.4, 3.6, 0)
    g.add(...frames, helmet)
    scene.add(g)
    return { ...p, g, frames, y: 0, vy: 0, wait: Math.random(), step: 0 }
  })

  // ---------- everything that floats ----------
  const bodies = []
  const body = (obj, extra) => {
    scene.add(obj)
    const b = {
      obj, x: 0, y: 0, z: 0, vx: 0, vy: 0, ax: 0, ay: 0, az: 0, wx: 0, wy: 0, wz: 0,
      home: { x: 0, y: 0, z: 0 }, rest: [0, 0, 0], pull: 1, r: 10, s: 1, held: false, seed: Math.random() * TAU, ...extra,
    }
    bodies.push(b)
    return b
  }

  const loader = new THREE.TextureLoader()
  const sheetGeo = new THREE.PlaneGeometry(28, 17.5)
  const cardGeo = new THREE.BoxGeometry(30, 19.5, 0.5)
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff })
  const discs = folders.map((f, i) => {
    const tone = toneOf(i)
    const g = new THREE.Group()
    const back = new THREE.Mesh(voxels(folderBack(tone), 2.4), solid)
    back.position.z = -3.2
    const flap = new THREE.Group()
    flap.position.set(0, -FOLDER.h / 2, 0)
    const front = new THREE.Mesh(voxels(folderFront(tone), 2.8), solid)
    front.position.set(0, FOLDER.front / 2, 2)
    flap.add(front)
    // a card per project, tucked in one behind the other
    const cards = f.works.slice(0, 3).map((p, k) => {
      const card = new THREE.Group()
      const tex = loader.load(posterSrc(p), () => redraw())
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      const pic = new THREE.Mesh(sheetGeo, new THREE.MeshBasicMaterial({ map: tex }))
      pic.position.z = 0.3
      card.add(new THREE.Mesh(cardGeo, white), pic)
      card.position.set(k * 1.2, 0, -0.5 - k * 0.6)
      g.add(card)
      return card
    })
    g.add(back, flap)
    return body(g, { folder: i, flap, cards, pull: 9, open: 0, hover: false, opened: false, rest: [0.1, 0, 0] })
  })
  const toys = TOYS.map((t) => {
    const g = new THREE.Group()
    g.add(block(t.name, 5))
    return body(g, { toy: t, pull: 0.5, rest: [0.12, t.rest, t.tip || 0] })
  })

  // ---------- layout ----------
  let W = 1
  let H = 1
  let L = null
  let floorR = 1
  let floorY = 0
  function resize() {
    W = host.clientWidth || innerWidth // it's measured before it's shown, too (prepare)
    H = host.clientHeight || innerHeight
    L = layout(W, H, folders.length)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.position.z = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    camera.far = camera.position.z + 4500
    camera.updateProjectionMatrix()
    floorR = L.R
    floorY = -H / 2 + L.rim - L.R
    planet.position.set(0, floorY, -10)
    ground.scale.set(floorR, floorR, 160)
    const small = L.phone ? 0.62 : 1
    for (const m of props) {
      const s = (m.userData.flag ? 5 : 4) * small
      const g = sprite(m.userData.flag ? 'flag' : 'flowers')
      m.scale.setScalar(s)
      const r = floorR + (g.h / 2 - 1.2) * s
      m.position.set(Math.cos(m.userData.a) * r, Math.sin(m.userData.a) * r, 20)
      m.rotation.z = m.userData.a - Math.PI / 2
    }
    for (const p of pets) {
      p.s = 3.5 * small
      p.g.scale.setScalar(p.s)
      p.x = ((L.phone ? p.phone : p.at) - 0.5) * W
    }
    word.position.set(L.word.x - W / 2, H / 2 - L.word.y, 0)
    word.scale.setScalar(L.word.s)
    for (const b of discs) {
      const f = L.folders[b.folder]
      b.home = { x: f.x - W / 2, y: H / 2 - f.y, z: 30 }
      b.s = L.px
      b.r = 17 * L.px
      b.rest[1] = b.home.x < -20 ? 0.3 : b.home.x > 20 ? -0.3 : 0.16 // turned toward the middle
    }
    for (const b of toys) {
      const [px, band] = L.phone ? b.toy.phone || [] : [b.toy.x]
      const py = L.phone ? L.bands[band] / H : b.toy.y
      b.away = px === undefined || (L.phone && !L.bands[band]) // no room for this one on a phone
      b.obj.visible = !b.away
      b.s = b.toy.s * (L.phone ? 0.62 : clamp(H / 900, 0.7, 1))
      const g = sprite(b.toy.name)
      b.r = (Math.max(g.w, g.h) / 2) * b.s * 0.9
      if (!b.away) b.home = { x: (px - 0.5) * W, y: (0.5 - py) * H, z: 60 }
    }
    for (const b of bodies) if (!b.held) Object.assign(b, { x: b.home.x, y: b.home.y })
    skyMat.uniforms.size.value.set(W, H)
    skyMat.uniforms.ratio.value = renderer.getPixelRatio()
    skyMat.uniforms.rim.value.set(W / 2, H / 2 + floorY, floorR)
    starMat.uniforms.span.value.set(W, H)
    onLayout(L)
  }

  // ---------- moving ----------
  const settle = (a, rest) => a - rest - Math.round((a - rest) / TAU) * TAU // how far from facing us, the short way round
  function move(b, dt, t) {
    if (b.held) {
      // follows the hand, trailing its weight
      b.wz += -b.vx * 0.0006
      b.wy += b.vx * 0.0011
      b.wx += -b.vy * 0.0008
    } else {
      b.vx += (b.home.x - b.x) * b.pull * dt
      b.vy += (b.home.y - b.y) * b.pull * dt
      const drag = Math.exp(-dt * (b.folder !== undefined ? 2.6 : 0.55))
      b.vx *= drag
      b.vy *= drag
      b.x += b.vx * dt
      b.y += b.vy * dt
      // off the screen's edges, the bar and the planet
      const mx = W / 2 - b.r * 0.7
      if (Math.abs(b.x) > mx) {
        b.x = Math.sign(b.x) * mx
        if (b.vx * b.x > 0) bump(b, 'vx')
      }
      const roof = H / 2 - L.bar - b.r * 0.7
      if (b.y > roof) {
        b.y = roof
        if (b.vy > 0) bump(b, 'vy')
      }
      const ground = floorY + Math.sqrt(Math.max(0, floorR ** 2 - b.x ** 2)) + b.r * 0.8
      if (b.y < ground) {
        b.y = ground
        if (b.vy < 0) bump(b, 'vy')
      }
    }
    const k = b.folder !== undefined ? 26 : 3.2
    const spin = Math.exp(-dt * (b.folder !== undefined ? 5 : 1.1))
    const lean = b.lean || [0, 0]
    b.wx = (b.wx - settle(b.ax, b.rest[0] + lean[1]) * k * dt) * spin
    b.wy = (b.wy - settle(b.ay, b.rest[1] + lean[0]) * k * dt) * spin
    b.wz = (b.wz - settle(b.az, b.rest[2]) * k * dt) * spin
    b.ax += b.wx * dt
    b.ay += b.wy * dt
    b.az += b.wz * dt
    b.bob = Math.sin(t * 0.7 + b.seed) * (b.folder !== undefined ? 6 : 10) * (L.phone ? 0.6 : 1)
  }
  function bump(b, axis) {
    if (Math.abs(b[axis]) > 160) sound('bump')
    b[axis] *= -0.62
    b.wy += b.vy * 0.004
    b.wz += b.vx * 0.003
  }
  function collide() {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]
        const b = bodies[j]
        if (a.away || b.away) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 1
        const over = a.r + b.r - d
        if (over <= 0 || (a.folder !== undefined && b.folder !== undefined && !a.held && !b.held)) continue
        const nx = dx / d
        const ny = dy / d
        const ma = a.held ? 0 : a.folder !== undefined ? 0.35 : 1
        const mb = b.held ? 0 : b.folder !== undefined ? 0.35 : 1
        const m = ma + mb || 1
        a.x -= nx * over * (ma / m) * 0.5
        a.y -= ny * over * (ma / m) * 0.5
        b.x += nx * over * (mb / m) * 0.5
        b.y += ny * over * (mb / m) * 0.5
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (v >= 0) continue
        if (v < -160) sound('bump')
        const push = (-1.6 * v) / m
        a.vx -= nx * push * ma
        a.vy -= ny * push * ma
        b.vx += nx * push * mb
        b.vy += ny * push * mb
        a.wz += push * 0.004 * ma
        b.wy += push * 0.006 * mb
      }
    }
  }

  const peek = { x: 0, y: 0, toX: 0, toY: 0 }
  const v3 = new THREE.Vector3()
  let last = 0
  let t = 0
  let age = 0 // seconds since the Arena opened
  let raf = 0
  const easeOut = (u) => 1 - (1 - clamp(u, 0, 1)) ** 4

  function pose(b, i) {
    const come = reducedMotion ? 1 : easeOut((age - 0.35 - i * 0.07) / 0.9)
    b.obj.position.set(b.x, b.y + (reducedMotion ? 0 : b.bob || 0), b.home.z - (1 - come) * 2600)
    b.obj.scale.setScalar(b.s)
    b.obj.rotation.set(b.ax + (1 - come) * 2.4, b.ay + (1 - come) * 3, b.az)
    if (b.folder === undefined) return
    const to = b.opened ? 1.12 : b.hover || b.held ? 0.52 : 0.1
    b.open += (to - b.open) * (reducedMotion ? 1 : 1 - Math.exp(-frameDt * 12))
    b.flap.rotation.x = b.open
    b.cards.forEach((c, k) => {
      c.position.y = 0.6 + b.open * (11 - k * 2)
      c.rotation.z = b.open * (0.09 - k * 0.12)
    })
    // where the page's button for this folder should be
    v3.set(b.x, b.obj.position.y, b.home.z).project(camera)
    onPlace(b.folder, (v3.x + 1) * 0.5 * W, (1 - v3.y) * 0.5 * H, b.s * (camera.position.z / (camera.position.z - b.home.z)), come)
  }

  let frameDt = 0
  function draw(now) {
    const real = Math.min((now - last) / 1000 || 0, 0.1)
    last = now
    age += real
    const dt = reducedMotion ? 0 : Math.min(real, 1 / 30)
    frameDt = real
    t += dt
    peek.x += (peek.toX - peek.x) * (1 - Math.exp(-real * 3))
    peek.y += (peek.toY - peek.y) * (1 - Math.exp(-real * 3))
    camera.position.x = peek.x * 46
    camera.position.y = peek.y * 26
    camera.lookAt(0, 0, -300)

    const warp = reducedMotion ? 0 : 1 - easeOut(age / 1.5)
    starMat.uniforms.time.value = t
    starMat.uniforms.warp.value = warp
    starMat.uniforms.travel.value += real * (reducedMotion ? 0 : 6 + warp * 2600)

    write(reducedMotion ? 1 : Math.round(easeInOut(clamp((age - 0.5) / 1.3, 0, 1)) * 400) / 400)
    word.rotation.set(-peek.y * 0.1, peek.x * 0.2 + Math.sin(t * 0.4) * 0.05, 0)
    const lap = reducedMotion ? 0.35 : t * 0.42 + 0.3
    const shown = reducedMotion ? 1 : easeOut((age - 1.5) / 1.1)
    ring.visible = shown > 0
    ring.scale.setScalar(0.001 + shown)
    // the rocket flies along the ring, nose first, always side-on to us
    ring.updateMatrix()
    rocket.position.set(Math.cos(lap) * RING, Math.sin(lap) * RING, 0).applyMatrix4(ring.matrix)
    ahead.set(Math.cos(lap + 0.05) * RING, Math.sin(lap + 0.05) * RING, 0).applyMatrix4(ring.matrix).sub(rocket.position)
    rocket.rotation.set(0, 0.5, Math.atan2(ahead.y, ahead.x) - Math.PI / 2)
    rocket.scale.setScalar(0.001 + shown)

    planet.rotation.z = t * 0.016 + 0.1
    for (const p of pets) {
      const top = floorY + Math.sqrt(floorR ** 2 - p.x ** 2)
      if (dt) {
        // slow moon hops, with a rest between them
        p.wait -= dt
        if (p.y <= 0 && p.wait <= 0) p.vy = 46 + Math.random() * 22
        p.vy -= 62 * dt
        p.y = Math.max(0, p.y + p.vy * dt)
        if (p.y === 0 && p.vy < 0) {
          p.vy = 0
          if (p.wait <= 0) p.wait = 0.5 + Math.random() * 1.8
        }
        p.step += dt * (p.y > 0 ? 2 : 5)
        const second = Math.floor(p.step) % 2 === 1
        p.frames[0].visible = !second
        p.frames[1].visible = second
      }
      p.g.position.set(p.x, top + p.y * (p.s / 3.5) + 6.6 * p.s, 46)
      p.g.rotation.set(0, 0.22, -p.x / floorR + (p.y > 0 ? clamp(p.vy, -40, 40) * 0.003 : 0))
    }

    if (dt) {
      for (const b of bodies) if (!b.away) move(b, dt, t)
      collide()
    }
    bodies.forEach((b, i) => !b.away && pose(b, i))
    showTag()
    renderer.render(scene, camera)
  }
  const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2)

  function loop(now) {
    raf = requestAnimationFrame(loop)
    draw(now)
  }
  /** With motion reduced nothing moves by itself, so draw only when something changed. */
  let queued = 0
  const redraw = () => {
    if (!reducedMotion || !on || queued) return
    queued = requestAnimationFrame((now) => {
      queued = 0
      draw(now)
    })
  }

  // ---------- picking things up ----------
  const spot = (e) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left - W / 2, y: H / 2 - (e.clientY - r.top) }
  }
  const shift = (z) => camera.position.z / (camera.position.z - z) // things nearer the eye sit further out
  function under(e) {
    const p = spot(e)
    const pet = pets.find((q) => Math.abs(p.x - q.g.position.x) < 12 * q.s && Math.abs(p.y - q.g.position.y) < 9 * q.s)
    if (pet) return { pet }
    let best = null
    let near = 1
    for (const b of toys) {
      if (b.away) continue
      const g = sprite(b.toy.name)
      const k = shift(b.home.z)
      const d = Math.max(Math.abs(p.x - b.x * k) / ((g.w / 2) * b.s + 8), Math.abs(p.y - (b.y + (b.bob || 0)) * k) / ((g.h / 2) * b.s + 8))
      if (d < near) {
        near = d
        best = b
      }
    }
    return best && { toy: best }
  }

  let over = null
  function showTag() {
    if (!over) return
    const g = sprite(over.toy.name)
    const w = Math.round(g.w * over.s + 16)
    const h = Math.round(g.h * over.s + 16)
    v3.copy(over.obj.position).project(camera)
    tag.style.width = `${w}px`
    tag.style.height = `${h}px`
    tag.style.transform = `translate(${((v3.x + 1) * 0.5 * W - w / 2).toFixed(1)}px, ${((1 - v3.y) * 0.5 * H - h / 2).toFixed(1)}px)`
  }
  function point(b) {
    if (over === b) return
    over = b
    tag.hidden = !b
    if (b) tag.firstElementChild.textContent = b.toy.label
    redraw()
  }

  let hand = null
  /** Take hold of a floating thing; `done(moved)` runs when it's let go. */
  function hold(b, e, el, done = () => {}) {
    const p = spot(e)
    hand = { b, el, id: e.pointerId, dx: b.x - p.x, dy: b.y - p.y, from: p, at: e.timeStamp, x: b.x, y: b.y, moved: false, done }
    el.setPointerCapture(e.pointerId)
    el.addEventListener('pointermove', drag)
    el.addEventListener('pointerup', drop)
    el.addEventListener('pointercancel', drop)
  }
  function drag(e) {
    if (!hand || e.pointerId !== hand.id) return
    const p = spot(e)
    const { b } = hand
    if (!hand.moved) {
      if (Math.hypot(p.x - hand.from.x, p.y - hand.from.y) < 6) return
      hand.moved = b.held = true
      host.classList.add('is-holding')
      sound('grab')
    }
    const x = p.x + hand.dx
    const y = p.y + hand.dy
    const dt = Math.max(1, e.timeStamp - hand.at) / 1000
    b.vx = b.vx * 0.5 + ((x - hand.x) / dt) * 0.5
    b.vy = b.vy * 0.5 + ((y - hand.y) / dt) * 0.5
    Object.assign(hand, { x, y, at: e.timeStamp })
    b.x = clamp(x, -W / 2, W / 2)
    b.y = clamp(y, -H / 2, H / 2)
    redraw()
  }
  function drop(e) {
    if (!hand || e.pointerId !== hand.id) return
    const { b, el, moved, done, at } = hand
    el.removeEventListener('pointermove', drag)
    el.removeEventListener('pointerup', drop)
    el.removeEventListener('pointercancel', drop)
    hand = null
    b.held = false
    host.classList.remove('is-holding')
    if (moved) {
      sound('drop')
      if (e.timeStamp - at > 90 || reducedMotion) b.vx = b.vy = 0 // set down, not thrown
      const v = Math.hypot(b.vx, b.vy)
      if (v > 2600) {
        b.vx *= 2600 / v
        b.vy *= 2600 / v
      }
      if (b.folder !== undefined && reducedMotion) Object.assign(b, { x: b.home.x, y: b.home.y })
    }
    redraw()
    done(moved)
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return
    const hit = under(e)
    if (!hit) return
    e.preventDefault()
    if (hit.pet) {
      sound('pet')
      if (!reducedMotion) hit.pet.vy = 105
      return
    }
    point(hit.toy)
    hold(hit.toy, e, canvas, () => e.pointerType !== 'mouse' && point(null))
  })
  canvas.addEventListener('pointermove', (e) => {
    if (hand || e.pointerType !== 'mouse') return
    const hit = under(e)
    canvas.style.cursor = hit?.toy ? 'grab' : hit?.pet ? 'pointer' : ''
    point(hit?.toy || null)
  })
  canvas.addEventListener('pointerleave', () => !hand && point(null))
  host.addEventListener('pointermove', (e) => {
    if (reducedMotion || e.pointerType !== 'mouse') return
    peek.toX = (e.clientX / W) * 2 - 1
    peek.toY = 1 - (e.clientY / H) * 2
  })
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())

  let on = false
  const watch = new ResizeObserver(() => {
    if (!on) return
    resize()
    redraw()
  })
  watch.observe(host)

  return {
    /** Get everything onto the graphics card before the visit, so the desktop opens without a pause. */
    async prepare() {
      resize()
      await renderer.compileAsync(scene, camera)
      if (!on) renderer.render(scene, camera)
    },
    start() {
      if (on) return
      on = true
      age = 0
      resize()
      for (const b of bodies) Object.assign(b, { x: b.home.x, y: b.home.y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, ax: b.rest[0], ay: b.rest[1], az: b.rest[2], opened: false, hover: false })
      last = performance.now()
      if (reducedMotion) draw(last)
      else raf = requestAnimationFrame(loop)
    },
    stop() {
      on = false
      cancelAnimationFrame(raf)
      point(null)
    },
    /** The pointer (or the focus) is on a folder: lift its flap and turn it that way. */
    hover(i, is, x = 0, y = 0) {
      const b = discs[i]
      b.hover = is
      b.lean = is ? [x * 0.5, y * 0.35] : [0, 0]
      redraw()
    },
    /** A folder whose window is open stands open. */
    setOpen(i, is) {
      if (discs[i].opened === is) return
      discs[i].opened = is
      if (is && !reducedMotion) discs[i].wx -= 3
      redraw()
    },
    holdFolder: (i, e, el, done) => hold(discs[i], e, el, done),
    redraw,
  }
}
