// The hall's architecture: a ring-shaped picture gallery under a glass vault. Marble ribs spring
// from pilasters between the works, the sky moves overhead (clouds by day, stars by night), its
// light falls through the panes onto a patterned marble floor, and the wall opposite each work
// has something to look at or sit on.
// All of it is unlit with the shading baked into vertex colours, so it costs very little to draw.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvasTexture, marbleTexture } from './materials.js'
import { noiseTexture } from './pbr.js'

export const SPRING = 4.75 // where the wall ends and the vault begins
const RISE = 2.35 // from there to the top of the vault
const COVE = 0.17 // how much of the arc is stone before the glass starts (of a half turn)
const TAU = Math.PI * 2

/** Bake light into a geometry: brightest where it faces the glass roof, a touch darker near the floor. */
function bake(geo, color = null) {
  const g = geo.index ? geo.toNonIndexed() : geo
  if (!geo.attributes.normal) g.computeVertexNormals()
  const pos = g.attributes.position
  const nor = g.attributes.normal
  const out = new Float32Array(pos.count * 3)
  const c = new THREE.Color(color ?? 0xffffff)
  for (let i = 0; i < pos.count; i++) {
    const ny = nor.getY(i)
    const floor = 0.82 + 0.18 * Math.min(1, Math.max(0, pos.getY(i)) / 0.9)
    const v = Math.min(1.08, (0.84 + 0.2 * ny + 0.07 * nor.getX(i) - 0.09 * Math.abs(nor.getZ(i))) * floor)
    out.set([c.r * v, c.g * v, c.b * v], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name)
  return g
}
const at = (geo, x, y, z) => geo.translate(x, y, z)

/** A moulding swept round the ring. `profile` runs [distance from the wall, height]. */
function sweep(wallR, into, profile, start = 0, length = TAU) {
  const g = new THREE.LatheGeometry(profile.map(([d, y]) => new THREE.Vector2(wallR + into * d, y)), 300, start, length)
  const nor = g.attributes.normal
  const pos = g.attributes.position
  const out = new Float32Array(pos.count * 3)
  // the lathe's normals face either way, so shade by the slope of the profile instead
  const n = profile.length
  for (let i = 0; i < pos.count; i++) {
    const k = i % n
    const [d0, y0] = profile[Math.max(0, k - 1)]
    const [d1, y1] = profile[Math.min(n - 1, k + 1)]
    const l = Math.hypot(d1 - d0, y1 - y0) || 1
    const up = -(d1 - d0) / l // a surface that steps back toward the wall as it rises catches the light
    const v = 0.88 + 0.2 * up
    out.set([v, v, v], i * 3)
    nor.setXYZ(i, 0, 1, 0)
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  return g
}

/** The sky the glass shows, in the direction you're looking through it. */
function vaultSky() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, day: { value: 1 }, haze: { value: new THREE.Color() }, noiseMap: { value: noiseTexture() } },
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, day;
      uniform vec3 haze;
      uniform sampler2D noiseMap;
      varying vec3 vAt;
      float n(vec2 p) { return textureLod(noiseMap, p, 0.0).r; }
      float fbm(vec2 p) { return 0.56 * n(p) + 0.29 * n(p * 2.3 + 0.31) + 0.15 * n(p * 5.9 + 0.73); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 ray = vAt - cameraPosition;
        vec3 d = normalize(ray);
        float up = clamp(abs(d.y), 0.0, 1.0);
        vec2 dome = d.xz / (up + 0.32);

        vec2 cp = dome * 0.17 + vec2(time * 0.0022, time * 0.0009);
        float dens = fbm(cp);
        float toSun = fbm(cp + vec2(0.012, -0.009));
        float edge = clamp((dens - toSun) * 5.0 + 0.55, 0.0, 1.0);

        vec3 blue = mix(vec3(0.42, 0.66, 0.84), vec3(0.075, 0.27, 0.62), pow(up, 0.55));
        vec3 bright = mix(blue, mix(vec3(0.60, 0.68, 0.77), vec3(1.0, 0.985, 0.95), edge), smoothstep(0.42, 0.6, dens) * 0.94);

        vec3 dark = mix(vec3(0.030, 0.070, 0.150), vec3(0.006, 0.016, 0.052), pow(up, 0.5));
        vec2 sp = dome * 46.0;
        vec2 id = floor(sp);
        float h = hash(id);
        vec2 off = fract(sp) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
        dark += step(0.8, h) * smoothstep(0.12, 0.0, length(off)) * (0.4 + 0.9 * fract(h * 57.0)) * (0.75 + 0.25 * sin(time * (0.6 + h * 1.6) + h * 40.0)) * vec3(0.8, 0.88, 1.0);
        dark = mix(dark, mix(vec3(0.016, 0.034, 0.070), vec3(0.10, 0.15, 0.23), edge), smoothstep(0.48, 0.72, dens) * 0.85);

        vec3 c = mix(dark, bright, day);
        c = mix(c, haze, smoothstep(14.0, 46.0, length(ray)) * 0.75);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** Marble laid as diamonds in two tones with thin joints. One tile of the pattern, repeating. */
function floorTexture() {
  const t = marbleTexture()
  const cv = t.image
  const S = cv.width
  const ctx = cv.getContext('2d')
  const H = S / 2
  const diamond = (cx, cy) => {
    ctx.beginPath()
    ctx.moveTo(cx, cy - H / 2)
    ctx.lineTo(cx + H / 2, cy)
    ctx.lineTo(cx, cy + H / 2)
    ctx.lineTo(cx - H / 2, cy)
    ctx.closePath()
  }
  ctx.globalCompositeOperation = 'multiply'
  const tones = ['#7f918f', '#8c9b98', '#76898a', '#869693']
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      diamond(H / 2 + i * H, H / 2 + j * H)
      ctx.fillStyle = tones[i + j * 2]
      ctx.fill()
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  for (const [w, c] of [[5, 'rgba(60,62,60,0.35)'], [1.5, 'rgba(255,255,255,0.35)']]) {
    ctx.lineWidth = w
    ctx.strokeStyle = c
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      diamond(H / 2 + i * H, H / 2 + j * H)
      ctx.stroke()
    }
  }
  t.repeat.set(1, 1)
  t.needsUpdate = true
  return t
}

/** The light a bay of the roof throws on the floor: rows of panes, soft at the edges. */
const panesTexture = () =>
  canvasTexture(256, 512, (ctx, w, h) => {
    ctx.shadowColor = '#fff'
    ctx.shadowBlur = 9
    ctx.shadowOffsetX = 1000
    ctx.fillStyle = '#fff'
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) ctx.fillRect(-1000 + 26 + i * 70, 28 + j * 93, 62, 84)
    ctx.shadowColor = 'transparent'
    ctx.globalCompositeOperation = 'destination-in'
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(0,0,0,0.25)')
    g.addColorStop(0.45, 'rgba(0,0,0,1)')
    g.addColorStop(1, 'rgba(0,0,0,0.2)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })

// ---------- what stands along the walls: local x points away from the wall, y up, z along it ----------
const MARBLE = 0xebe7dd

function pedestalUrn() {
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 36)
  const parts = [
    bake(at(new THREE.BoxGeometry(0.62, 0.12, 0.62), 0, 0.06, 0), MARBLE),
    bake(at(new THREE.BoxGeometry(0.5, 0.82, 0.5), 0, 0.53, 0), 0x3f5a5c),
    bake(at(new THREE.BoxGeometry(0.6, 0.09, 0.6), 0, 0.985, 0), MARBLE),
    bake(at(lathe([
      [0, 0], [0.17, 0], [0.17, 0.04], [0.1, 0.07], [0.075, 0.13], [0.09, 0.17], [0.2, 0.27], [0.28, 0.42], [0.3, 0.56],
      [0.27, 0.68], [0.17, 0.77], [0.13, 0.84], [0.145, 0.9], [0.21, 0.95], [0.21, 0.98], [0.16, 0.98], [0.1, 0.9],
    ]), 0, 1.03, 0), MARBLE),
  ]
  for (const s of [-1, 1]) parts.push(bake(new THREE.TorusGeometry(0.11, 0.02, 8, 20, Math.PI).rotateZ((-s * Math.PI) / 2).translate(s * 0.2, 1.79, 0).rotateY(Math.PI / 2), 0xb8924c))
  return mergeGeometries(parts)
}

function bench() {
  const parts = [bake(at(new RoundedBoxGeometry(0.62, 0.17, 2.1, 3, 0.07), 0, 0.46, 0), 0x8f2433), bake(at(new THREE.BoxGeometry(0.56, 0.05, 2.02), 0, 0.36, 0), 0xb8924c)]
  // seams across the velvet
  for (const z of [-0.52, 0, 0.52]) parts.push(bake(at(new THREE.BoxGeometry(0.6, 0.006, 0.014), 0, 0.546, z), 0x5a1420))
  for (const x of [-0.23, 0.23]) for (const z of [-0.92, 0.92]) parts.push(bake(at(new THREE.CylinderGeometry(0.02, 0.014, 0.34, 10), x, 0.17, z), 0xb8924c))
  return mergeGeometries(parts)
}

function oliveTree() {
  let seed = 23
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const pot = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.24, 0.05], [0.3, 0.42], [0.35, 0.46], [0.35, 0.54], [0.3, 0.54], [0.28, 0.48], [0, 0.48]].map(([r, y]) => new THREE.Vector2(r, y)), 36)
  const parts = [bake(pot, MARBLE)]
  const limb = (a, b, r0, r1) => {
    const dir = new THREE.Vector3().subVectors(b, a)
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 8).translate(0, dir.length() / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
    parts.push(bake(g.translate(a.x, a.y, a.z), 0x6d5a45))
  }
  const v = (x, y, z) => new THREE.Vector3(x, y, z)
  const fork = v(0.03, 1.28, -0.02)
  limb(v(0, 0.46, 0), v(-0.03, 0.9, 0.03), 0.04, 0.034)
  limb(v(-0.03, 0.88, 0.03), fork, 0.034, 0.028)
  const crowns = [[v(0.02, 1.98, 0), 0.4], [v(0.2, 1.68, 0.24), 0.31], [v(-0.18, 1.72, -0.24), 0.32], [v(0.12, 1.62, -0.26), 0.27], [v(-0.12, 1.6, 0.26), 0.27]]
  for (const [c] of crowns) limb(fork, c, 0.022, 0.008)
  // leaves: slim folded blades, dark above and silver below, lighter toward the light
  const pos = []
  const nor = []
  const col = []
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const c = new THREE.Color()
  for (const [mid, r] of crowns) {
    for (let i = 0; i < r * 760; i++) {
      const dir = v(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize()
      const p = dir.clone().multiplyScalar(r * (0.45 + 0.6 * Math.sqrt(rnd()))).add(mid)
      q.setFromEuler(e.set(rnd() * TAU, rnd() * TAU, rnd() * TAU))
      const L = 0.05 + rnd() * 0.035
      const W = 0.012 + rnd() * 0.006
      const [a, b, t, s] = [v(0, -L, 0), v(W, 0, 0.006), v(0, L, 0), v(-W, 0, 0.006)].map((k) => k.applyQuaternion(q).add(p))
      const lift = 0.62 + 0.3 * dir.y + rnd() * 0.3
      c.set(rnd() < 0.3 ? 0x9fb09a : 0x5f7a55).multiplyScalar(lift)
      for (const k of [a, b, t, a, t, s]) {
        pos.push(k.x, k.y, k.z)
        nor.push(0, 1, 0)
        col.push(c.r, c.g, c.b)
      }
    }
  }
  const leaves = new THREE.BufferGeometry()
  for (const [name, arr] of [['position', pos], ['normal', nor], ['color', col]]) leaves.setAttribute(name, new THREE.Float32BufferAttribute(arr, 3))
  parts.push(leaves)
  return mergeGeometries(parts)
}

/**
 * @param RI, RO the ring's inner and outer walls
 * @param slots how many works hang round it (alternating inner and outer wall), one every `step` radians
 * @param doorGap the angle the doorway takes out of the outer wall, centred on 0
 */
export function createHall({ scene, RI, RO, slots, step, doorGap, shadowMap }) {
  const RC = (RI + RO) / 2
  const HALF = (RO - RI) / 2
  const add = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat)
    scene.add(m)
    return m
  }
  const wallMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const stone = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const props = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const iron = new THREE.MeshBasicMaterial()
  // three re-checks a material's shader whenever it goes from plain to instanced meshes, so those have their own
  const stoneRing = stone.clone()
  const ironRing = iron.clone()
  const open = [doorGap / 2, TAU - doorGap] // everything on the outer wall below the cornice leaves the doorway free

  // ---------- walls ----------
  const wall = (r, start, length) => {
    const g = new THREE.CylinderGeometry(r, r, SPRING, 300, 8, true, start, length).translate(0, SPRING / 2, 0)
    const pos = g.attributes.position
    const out = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / SPRING
      const v = 0.8 + 0.2 * Math.min(1, t * 1.7) - 0.16 * Math.max(0, t - 0.86) / 0.14
      out.set([v, v, v], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3))
    return g
  }
  add(wall(RI, 0, TAU), wallMat)
  add(wall(RO, ...open), wallMat)

  // ---------- mouldings: skirting and cornice, then the stone foot of the vault ----------
  const SKIRT = [[0.07, 0], [0.07, 0.24], [0.05, 0.27], [0.06, 0.3], [0.03, 0.35], [0, 0.37]]
  const CORNICE = [[0, -0.42], [0.03, -0.4], [0.04, -0.32], [0.05, -0.3], [0.1, -0.24], [0.17, -0.15], [0.18, -0.12], [0.24, -0.11], [0.25, 0], [0.22, 0.03], [0.02, 0.05]]
  const cornice = CORNICE.map(([d, y]) => [d, y + SPRING])
  const arc = (a) => [HALF - Math.cos(a * Math.PI) * HALF, SPRING + Math.sin(a * Math.PI) * RISE] // [distance from the inner wall, height]
  const cove = Array.from({ length: 9 }, (_, i) => arc((i / 8) * COVE))
  const curb = [[...arc(COVE)], [arc(COVE)[0] + 0.03, arc(COVE)[1] - 0.12], [arc(COVE)[0] + 0.13, arc(COVE)[1] - 0.06], [arc(COVE)[0] + 0.12, arc(COVE)[1] + 0.08]]
  for (const [r, into, range] of [[RI, 1, [0, TAU]], [RO, -1, open]]) {
    add(sweep(r, into, SKIRT, ...range), stone)
    add(sweep(r, into, cornice), stone)
    add(sweep(r, into, cove), stone)
    add(sweep(r, into, curb), stone)
  }

  // ---------- the glass, its bars, and the ribs ----------
  const sky = vaultSky()
  const glassPts = Array.from({ length: 25 }, (_, i) => {
    const [d, y] = arc(COVE + (i / 24) * (1 - COVE * 2))
    return new THREE.Vector2(RI + d, y)
  })
  add(new THREE.LatheGeometry(glassPts, 300), sky)
  const bars = []
  const BARS = [0.28, 0.39, 0.5, 0.61, 0.72]
  for (const a of BARS) {
    const [d, y] = arc(a)
    bars.push(new THREE.TorusGeometry(RI + d, a === 0.5 ? 0.045 : 0.022, 4, 360).rotateX(Math.PI / 2).translate(0, y - 0.03, 0))
  }
  add(mergeGeometries(bars), iron)

  // a slice of the vault, in the plane across the hall: x from the centre line, y up
  const archShape = (outer, inner, from = 0, legs = 0) => {
    const pts = []
    const N = 40
    const p = (a, g) => new THREE.Vector2(-Math.cos(a * Math.PI) * (HALF + g), SPRING + Math.sin(a * Math.PI) * (RISE + g))
    if (legs) pts.push(new THREE.Vector2(-HALF - outer, 0))
    for (let i = 0; i <= N; i++) pts.push(p(from + (i / N) * (1 - from * 2), outer))
    if (legs) pts.push(new THREE.Vector2(HALF + outer, 0), new THREE.Vector2(HALF + inner, 0))
    for (let i = N; i >= 0; i--) pts.push(p(from + (i / N) * (1 - from * 2), inner))
    if (legs) pts.push(new THREE.Vector2(-HALF - inner, 0))
    return new THREE.Shape(pts)
  }
  const slice = (shape, w) => new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -w / 2)
  const ribParts = [bake(slice(archShape(0.02, -0.16, 0, 1), 0.52)), bake(slice(archShape(-0.15, -0.23, 0, 0), 0.26))]
  for (const s of [-1, 1]) {
    const x = s * (HALF - 0.1)
    ribParts.push(
      bake(at(new THREE.BoxGeometry(0.34, 0.46, 0.66), x, 0.23, 0)),
      bake(at(new THREE.BoxGeometry(0.3, 0.06, 0.6), x, 0.5, 0)),
      bake(at(new THREE.BoxGeometry(0.4, 0.1, 0.68), x, SPRING - 0.47, 0)),
      bake(at(new THREE.BoxGeometry(0.62, 0.2, 0.78), x, SPRING - 0.06, 0)),
      // a sunk panel down the pilaster
      bake(at(new THREE.BoxGeometry(0.012, 3.3, 0.26), s * (HALF - 0.165), 2.35, 0), 0xc9c4b8),
    )
  }
  const spin = new THREE.Matrix4()
  const round = [] // what repeats round the ring: { m, at: [[angle, matrix]] }, drawn only where you can see it (see lookFrom)
  const ring = (geo, mat, angles) => {
    const m = new THREE.InstancedMesh(geo, mat, angles.length)
    round.push({ m, at: angles.map((th) => [th, spin.makeRotationY(th - Math.PI / 2).setPosition(RC * Math.sin(th), 0, RC * Math.cos(th)).clone()]) })
    m.frustumCulled = false
    scene.add(m)
    return m
  }
  const every = (n, f) => Array.from({ length: n }, (_, i) => f(i))
  ring(mergeGeometries(ribParts), stoneRing, every(slots, (i) => (i + 0.5) * step))
  ring(slice(archShape(-0.01, -0.07, COVE), 0.05), ironRing, every(slots * 3, (i) => (Math.floor(i / 3) + ((i % 3) - 1) * 0.25) * step))

  // ---------- floor: diamonds of marble that follow the curve ----------
  const floorGeo = new THREE.RingGeometry(RI, RO, 360, 6)
  {
    const pos = floorGeo.attributes.position
    const uv = floorGeo.attributes.uv
    const out = new Float32Array(pos.count * 3)
    const TILE = (RO - RI) / 3
    const turns = Math.round((TAU * RC) / TILE)
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i))
      uv.setXY(i, ((i % 361) / 360) * turns, (r - RI) / TILE)
      const d = Math.abs(r - RC) / HALF
      out.fill(1 - d * d * 0.2, i * 3, i * 3 + 3)
    }
    floorGeo.setAttribute('color', new THREE.BufferAttribute(out, 3))
  }

  // the roof's light on the floor, one patch a bay, slanting with the sun
  const flat = (w, l, r, th, y, skew = 0) => {
    const g = new THREE.PlaneGeometry(w, l)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * skew)
    return g.rotateX(-Math.PI / 2).rotateY(th).translate(r * Math.sin(th), y, r * Math.cos(th))
  }
  const patchMat = new THREE.MeshBasicMaterial({ map: panesTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  add(mergeGeometries(every(slots, (i) => flat(3.4, 4.6, RC + 0.1, i * step, 0.007, 0.32))), patchMat).renderOrder = 2

  // ---------- opposite each work: an olive tree, a bench or an urn ----------
  const spots = every(slots, (i) => i).filter((i) => i !== 0) // the doorway is opposite the first one
  const kinds = [oliveTree(), bench(), pedestalUrn()]
  const shadows = []
  const place = new THREE.Matrix4()
  kinds.forEach((geo, k) => {
    const mine = spots.filter((i) => i % 3 === k)
    const m = new THREE.InstancedMesh(geo, props, mine.length)
    const at = []
    mine.forEach((i) => {
      const outer = i % 2 === 0 // works alternate walls, so this alternates the other way
      const r = outer ? RO - 0.62 : RI + 0.62
      const th = i * step
      place.makeRotationY(th + (outer ? Math.PI / 2 : -Math.PI / 2)).setPosition(r * Math.sin(th), 0, r * Math.cos(th))
      at.push([th, place.clone()])
      const [along, deep] = k === 1 ? [3.6, 1.7] : [1.7, 1.7]
      shadows.push(flat(along, deep, r, th, 0.006))
    })
    round.push({ m, at })
    m.frustumCulled = false
    scene.add(m)
  })
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, color: 0x000000 })
  add(mergeGeometries(shadows), shadowMat).renderOrder = 1

  return {
    /** The roof's first iron bar, over the inner side of the hall. */
    bar: { fromWall: arc(BARS[0])[0], y: arc(BARS[0])[1] - 0.03 },
    floorGeo,
    floorTexture,
    stone,
    wallMat,
    setPalette(c, n) {
      wallMat.color.copy(c.wall)
      stone.color.copy(c.stone)
      stoneRing.color.copy(c.stone)
      props.color.copy(c.props)
      iron.color.copy(c.iron)
      ironRing.color.copy(c.iron)
      sky.uniforms.haze.value.copy(c.bg)
      sky.uniforms.day.value = n.day
      patchMat.color.copy(c.sun)
      patchMat.opacity = n.patch
      shadowMat.opacity = n.shadow * 1.3
    },
    /** Draw the ribs, trees and benches within `reach` of an angle; the inner wall hides the rest of the ring. */
    lookFrom(angle, reach) {
      for (const { m, at } of round) {
        let n = 0
        for (const [th, matrix] of at) {
          const d = Math.abs(th - angle) % TAU
          if (Math.min(d, TAU - d) <= reach) m.setMatrixAt(n++, matrix)
        }
        m.count = n
        m.instanceMatrix.needsUpdate = true
      }
    },
    setTime(t) {
      sky.uniforms.time.value = t
    },
  }
}
