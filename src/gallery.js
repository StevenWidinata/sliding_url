// The museum: a curved hall (a ring, so the walk never ends) with works hanging zig-zag on the
// inner and outer walls, and a dark foyer outside a doorway in the outer wall.
// Everything uses unlit materials + baked shading so it stays fast on phones.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createPosterTextures, POSTER_ASPECT } from './posters.js'
import { shade, shadowTexture, poolTexture, beamTexture, dotTexture } from './materials.js'
import { createHall, SPRING } from './hall.js'
import { createFoyer } from './foyer.js'
import { UNREFLECTED } from './merge.js'
import { createMirror } from './mirror.js'
import { createArchways } from './archways.js'
import { createMascots } from './mascots.js'
import { WINGS } from './projects.js'

const TAU = Math.PI * 2
const FRAME_W = 2.7
const FRAME_H = FRAME_W / POSTER_ASPECT
const MAT = 0.22 // white mat around each work
const GOLD = 0.07 // slim gold frame around the mat
const BORDER = MAT + GOLD
const OUT_W = FRAME_W + BORDER * 2
const OUT_H = FRAME_H + BORDER * 2
const MIN_SLOTS = 20 // the ring repeats the works until it has at least this many frames
const SPACING = 7.6 // walking distance between one work and the next
const HALL_W = 7.2
const HALL_H = 6.2
const EYE = 1.62
const FRAME_Y = 2.2
const FRAME_YAW = THREE.MathUtils.degToRad(18) // works turn a little toward the approaching visitor
const STANDOFF = 0.1 + (OUT_W / 2) * Math.sin(FRAME_YAW)
const LOOK_AHEAD = 9
const DOOR_W = 3
const DOOR_H = 3.9
const FOYER_DEPTH = 12.6 // how far outside the door the visitor waits

export const PALETTES = {
  light: {
    bg: '#c9d6d6', wall: '#6b908d', floor: '#dedad1', stone: '#f0ece3', props: '#ffffff', iron: '#49575a', sun: '#fff0d2',
    brass: '#bd9648', cast: '#ffffff', mat: '#f6f3ec', bevel: '#e3dccf', panel: '#5c827f', groove: '#c3a058', guide: '#c39a4e',
    tint: 0.03, shadow: 0.3, pool: 0.3, shaft: 0.05, dust: 0.16, floorOverlay: 0.78, patch: 0.34, day: 1, fogNear: 13, fogFar: 60,
  },
  dark: {
    bg: '#0a1322', wall: '#1d3650', floor: '#5b6b82', stone: '#62718a', props: '#76839a', iron: '#0c121c', sun: '#8fb4f2',
    brass: '#b58c46', cast: '#c9d0e0', mat: '#d9d3c7', bevel: '#b8b0a2', panel: '#1a3048', groove: '#8f6f38', guide: '#d9b680',
    tint: 0.04, shadow: 0.5, pool: 0.75, shaft: 0.2, dust: 0.6, floorOverlay: 0.66, patch: 0.2, day: 0, fogNear: 9, fogFar: 44,
  },
}

const mod = (n, m) => ((n % m) + m) % m
const pad2 = (n) => String(n).padStart(2, '0')
const clamp01 = (v) => Math.min(1, Math.max(0, v))
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// points on the ring: angle th grows in the walking direction
const onRing = (r, th, y, out) => out.set(r * Math.sin(th), y, r * Math.cos(th))
const radial = (th, out) => out.set(Math.sin(th), 0, Math.cos(th))
const tangent = (th, out) => out.set(Math.cos(th), 0, -Math.sin(th))

/**
 * @param projects the works hung in the hall
 * @param works every work (the foyer's doors show works that hang elsewhere too)
 */
export function createGallery({ container, projects, works = projects, manager, reducedMotion = false, lowPower = false }) {
  const N = projects.length
  let SLOTS = N * Math.max(1, Math.ceil(MIN_SLOTS / N))
  if (SLOTS % 2) SLOTS += N // even, so inner/outer alternate cleanly all the way round
  const STEP = TAU / SLOTS
  const RC = (SLOTS * SPACING) / TAU // centre line of the hall
  const RI = RC - HALL_W / 2
  const RO = RC + HALL_W / 2
  const PATH_R = RC // the visitor walks down the middle of the hall
  const THETA_DOOR = 0 // opposite the first work (inner wall), between two outer works

  const listeners = { center: [], open: [], interact: [], foyerPick: [], through: [], arrived: [], mascot: [] }
  const emit = (type, ...args) => listeners[type].forEach((fn) => fn(...args))

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.debug.checkShaderErrors = import.meta.env.DEV // asking the driver for its log stalls the page
  // the foyer's shadows: nothing that casts one moves, so they're only drawn when asked for
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  container.appendChild(renderer.domElement)
  const canvas = renderer.domElement
  // a full-screen wash for the dip between a side door and its wing
  const veilEl = document.createElement('div')
  veilEl.setAttribute('aria-hidden', 'true')
  veilEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0'
  container.appendChild(veilEl)

  const scene = new THREE.Scene()
  scene.matrixWorldAutoUpdate = false // once a frame is enough: the mirrors draw the same scene again
  scene.fog = new THREE.Fog(0xffffff, 12, 50)
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 200)
  camera.layers.enable(UNREFLECTED)

  const shadowMap = shadowTexture()
  const poolMap = poolTexture()
  const beamMap = beamTexture()

  // ---------- hall ----------
  const gap = (DOOR_W + 0.6) / RO // the outer wall leaves room for the doorway
  const hall = createHall({ scene, RI, RO, slots: SLOTS, step: STEP, doorGap: gap, shadowMap })

  let reflector = null
  if (!lowPower) {
    reflector = createMirror(new THREE.RingGeometry(RI, RO, 256, 1), {
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0x8a8a8a,
    })
    reflector.rotation.x = -Math.PI / 2
    reflector.position.y = -0.002
    scene.add(reflector)
  }
  const floorMat = new THREE.MeshBasicMaterial({
    map: hall.floorTexture(), vertexColors: true, transparent: !!reflector, depthWrite: false,
  })
  const floor = new THREE.Mesh(hall.floorGeo, floorMat)
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  // a thin guide light along the walking line
  const guideMat = new THREE.MeshBasicMaterial({ fog: true })
  const guide = new THREE.Mesh(new THREE.TorusGeometry(PATH_R, 0.016, 4, 720), guideMat)
  guide.rotation.x = Math.PI / 2
  guide.position.y = 0.01
  scene.add(guide)

  // brass details: a picture rail along both walls and an inlaid line in the floor beside them
  const brassMat = new THREE.MeshBasicMaterial()
  const brassBackMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide })
  const RAIL_Y = SPRING - 0.72
  scene.add(new THREE.Mesh(new THREE.CylinderGeometry(RI + 0.03, RI + 0.03, 0.05, 360, 1, true).translate(0, RAIL_Y, 0), brassMat))
  scene.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(RO - 0.03, RO - 0.03, 0.05, 360, 1, true, THETA_DOOR + gap / 2, TAU - gap).translate(0, RAIL_Y, 0),
      brassBackMat,
    ),
  )
  for (const [a, b] of [[RI + 0.34, RI + 0.37], [RO - 0.37, RO - 0.34]]) {
    const inlay = new THREE.Mesh(new THREE.RingGeometry(a, b, 720, 1), brassMat)
    inlay.rotation.x = -Math.PI / 2
    inlay.position.y = 0.004
    scene.add(inlay)
  }

  // ---------- frames: slim gold frame, white mat, the work ----------
  const posterTextures = createPosterTextures(projects, manager, renderer)
  const posterMats = posterTextures.map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false }))
  const goldMat = new THREE.MeshBasicMaterial({ vertexColors: true })
  const matMat = new THREE.MeshBasicMaterial({ vertexColors: true })
  const bevelMat = new THREE.MeshBasicMaterial()
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, fog: false })
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, color: 0x000000 })
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  // recessed wall panels behind each work: a panel inside a thin shadow groove, painted in its wing's colour
  const wingPaint = Object.fromEntries(
    WINGS.map((w) => [
      w.id,
      { tint: new THREE.Color(w.tint), front: new THREE.MeshBasicMaterial(), back: new THREE.MeshBasicMaterial({ side: THREE.BackSide }) },
    ]),
  )
  const grooveMat = new THREE.MeshBasicMaterial()
  const grooveBackMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide })

  // lit from the picture light above: a touch brighter at the top
  const topLit = (lo, hi, h) => (x, y) => lo + (hi - lo) * clamp01(y / h + 0.5)
  const borderGeo = shade(new THREE.BoxGeometry(OUT_W, OUT_H, 0.09, 1, 6, 1), topLit(0.6, 1.15, OUT_H))
  const matGeo = shade(new THREE.PlaneGeometry(FRAME_W + MAT * 2, FRAME_H + MAT * 2, 1, 8), topLit(0.84, 1.03, FRAME_H + MAT * 2))
  const bevelGeo = new THREE.PlaneGeometry(FRAME_W + 0.035, FRAME_H + 0.035)
  const posterGeo = new THREE.PlaneGeometry(FRAME_W, FRAME_H)
  const shadowGeo = new THREE.PlaneGeometry(OUT_W * 1.5, OUT_H * 1.75)
  const poolGeo = new THREE.PlaneGeometry(OUT_W * 1.45, OUT_H * 1.7)
  // picture light: a brass bar on two arms, glowing underneath
  const LAMP_W = FRAME_W * 0.6
  const lampBarGeo = new THREE.CylinderGeometry(0.034, 0.034, LAMP_W, 16).rotateZ(Math.PI / 2)
  const lampGeo = mergeGeometries([
    lampBarGeo,
    ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.011, 0.011, 0.34, 8).rotateX(Math.atan2(0.32, 0.17)).translate(s * LAMP_W * 0.3, -0.085, -0.16)),
  ])
  const lampGlowGeo = new THREE.PlaneGeometry(LAMP_W * 0.94, 0.045)
  const PANEL_W = OUT_W + 1.5
  const PANEL_Y0 = 0.55
  const PANEL_H = RAIL_Y - 0.12 - PANEL_Y0

  // the works' own mascots, on the floor just past each frame
  const mascots = createMascots({ manager, shadowMap, wireMat: brassMat, barY: hall.bar.y, reducedMotion })
  const MASCOT_PAST = OUT_W / 2 + 0.75
  // how far from the wall: the inner one curves away, so there they stand further out to clear the frame
  // (right under the first iron bar of the roof, which Ping's trapeze hangs from)
  const MASCOT_OUT = { inner: hall.bar.fromWall, outer: 0.85 }

  const v1 = new THREE.Vector3()
  const v2 = new THREE.Vector3()
  const v3 = new THREE.Vector3()
  const slots = []
  const hung = [] // per slot, what hangs there: only the stretch you can see round the curve is drawn
  const hitTargets = []
  for (let s = 0; s < SLOTS; s++) {
    const pi = s % N
    const th = s * STEP
    const inner = s % 2 === 0
    const n = radial(th, new THREE.Vector3()).multiplyScalar(inner ? 1 : -1) // into the hall
    const t = tangent(th, new THREE.Vector3())
    const face = n.clone().multiplyScalar(Math.cos(FRAME_YAW)).addScaledVector(t, -Math.sin(FRAME_YAW))
    const wallR = inner ? RI : RO
    const parts = []
    hung.push(parts)

    // the recessed panel this work hangs on
    for (const [grow, inset, front, back] of [[0.05, 0.006, grooveMat, grooveBackMat], [0, 0.012, wingPaint[projects[pi].wing].front, wingPaint[projects[pi].wing].back]]) {
      const r = inner ? wallR + inset : wallR - inset
      const span = (PANEL_W + grow) / r
      const geo = new THREE.CylinderGeometry(r, r, PANEL_H + grow, 24, 1, true, th - span / 2, span)
      geo.translate(0, PANEL_Y0 + PANEL_H / 2, 0)
      const panel = new THREE.Mesh(geo, inner ? front : back)
      scene.add(panel)
      parts.push(panel)
    }

    // on the wall: soft shadow + the glow of the picture light
    const wall = new THREE.Group()
    onRing(wallR, th, FRAME_Y, wall.position).addScaledVector(n, 0.02)
    wall.lookAt(v1.copy(wall.position).add(n))
    const shadow = new THREE.Mesh(shadowGeo, shadowMat)
    shadow.position.set(0.25, -0.18, 0)
    const pool = new THREE.Mesh(poolGeo, poolMat)
    pool.position.set(0, 0.1, 0.005)
    wall.add(shadow, pool)
    scene.add(wall)

    // the work itself, turned a little toward the visitor
    const g = new THREE.Group()
    onRing(wallR, th, FRAME_Y, g.position).addScaledVector(n, STANDOFF)
    g.lookAt(v1.copy(g.position).add(face))
    const art = new THREE.Group() // scaled on hover
    const border = new THREE.Mesh(borderGeo, goldMat)
    const mat = new THREE.Mesh(matGeo, matMat)
    mat.position.z = 0.046
    const bevel = new THREE.Mesh(bevelGeo, bevelMat)
    bevel.position.z = 0.047
    const poster = new THREE.Mesh(posterGeo, posterMats[pi])
    poster.position.z = 0.048
    art.add(border, mat, bevel, poster)

    const lamp = new THREE.Group()
    lamp.position.set(0, OUT_H / 2 + 0.17, 0.32)
    lamp.add(new THREE.Mesh(lampGeo, brassMat))
    const glow = new THREE.Mesh(lampGlowGeo, lampGlowMat)
    glow.rotation.x = Math.PI / 2
    glow.position.y = -0.035
    lamp.add(glow)
    g.add(art, lamp)
    scene.add(g)

    for (const m of [poster, mat, border]) {
      m.userData.slot = s
      hitTargets.push(m)
    }
    parts.push(wall, g)
    if (projects[pi].mascot) {
      const r = inner ? wallR + MASCOT_OUT.inner : wallR - MASCOT_OUT.outer
      const m = mascots.add(projects[pi].mascot, s, onRing(r, th + (MASCOT_PAST + (mascots.hangs(projects[pi].mascot) ? 0.35 : 0)) / r, 0, v1))
      scene.add(m)
      parts.push(m)
    }
    slots.push({ s, pi, inner, group: g, art, poster, face, hover: 0 })
  }

  // archways where one wing hands over to the next (the ring repeats, so each one can appear more than once)
  const wingOfSlot = (s) => projects[mod(s, SLOTS) % N].wing
  const wingSide = (id) => {
    const nos = projects.map((p, i) => (p.wing === id ? i + 1 : 0)).filter(Boolean)
    const range = nos.length > 1 ? `Nos. ${pad2(nos[0])}–${pad2(nos[nos.length - 1])}` : `No. ${pad2(nos[0])}`
    return { wing: WINGS.find((w) => w.id === id), nos: range }
  }
  const boundaries = []
  for (let s = 0; s < SLOTS; s++) {
    if (wingOfSlot(s) === wingOfSlot(s - 1)) continue
    boundaries.push({ slot: s, th: (s - 0.5) * STEP, ahead: wingSide(wingOfSlot(s)) })
  }
  const archways = createArchways({
    scene,
    boundaries,
    hallW: HALL_W,
    hallH: HALL_H,
    place: (th, out) => onRing(RC, th, 0, out),
    along: (th, out) => tangent(th, out),
  })

  // light falling from the skylight, between the works (faded out as you walk through them)
  const shafts = []
  const shaftGeo = new THREE.PlaneGeometry(2.4, HALL_H * 1.15)
  for (let s = 0; s < SLOTS; s++) {
    const th = (s + 0.5) * STEP
    const m = new THREE.MeshBasicMaterial({
      color: 0xffffff, map: beamMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      forceSinglePass: true, // it's flat: drawing its back and front separately changes nothing
    })
    const p = new THREE.Mesh(shaftGeo, m)
    onRing(RC, th, HALL_H * 0.5, p.position)
    p.lookAt(v1.copy(p.position).add(tangent(th, v2)))
    p.rotateZ(s % 2 ? 0.16 : -0.12)
    scene.add(p)
    shafts.push(p)
  }

  // dust drifting in the light, kept in a box around the visitor
  const DUST = lowPower ? 220 : 480
  const DUST_BOX = 16
  const dustSeed = new Float32Array(DUST * 4)
  for (let i = 0; i < DUST * 4; i++) dustSeed[i] = Math.random()
  const dustPos = new Float32Array(DUST * 3)
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  const dustMat = new THREE.PointsMaterial({
    size: 0.045, map: dotTexture(), color: 0xffe6c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  scene.add(dust)

  // ---------- doorway + foyer (outside the outer wall) ----------
  const doorAt = onRing(RO, THETA_DOOR, 0, new THREE.Vector3())
  const door = new THREE.Group() // local: x along the wall, y up, z out toward the foyer
  door.position.copy(doorAt)
  door.lookAt(v1.copy(doorAt).add(radial(THETA_DOOR, v2)))
  scene.add(door)
  door.updateMatrixWorld(true)
  // a marble doorcase, a stone threshold over the thickness of the wall, and the wall above it
  const overdoorMat = new THREE.MeshBasicMaterial()
  const doorcase = (w, h, d, x, y, z, lo = 0.86, hi = 1) => {
    const m = new THREE.Mesh(shade(new THREE.BoxGeometry(w, h, d, 1, 4, 1), (px, py, pz) => (pz > -d / 2 + 0.001 ? 0.84 : 1) * (lo + (hi - lo) * clamp01(py / h + 0.5))), hall.stone)
    m.position.set(x, y, z)
    door.add(m)
  }
  for (const s of [-1, 1]) {
    doorcase(0.42, DOOR_H, 0.9, s * (DOOR_W / 2 + 0.21), DOOR_H / 2, 0.29)
    doorcase(0.5, 0.42, 0.16, s * (DOOR_W / 2 + 0.21), 0.21, -0.18)
  }
  doorcase(DOOR_W + 0.84, 0.4, 0.9, 0, DOOR_H + 0.2, 0.29, 0.94)
  doorcase(DOOR_W + 1.24, 0.12, 0.42, 0, DOOR_H + 0.46, -0.03, 0.9, 1.04)
  doorcase(DOOR_W + 0.84, 0.03, 1.16, 0, -0.002, 0.2, 0.8, 0.9)
  const overdoor = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.9, SPRING - DOOR_H - 0.3, 0.7), overdoorMat)
  overdoor.position.set(0, (SPRING + DOOR_H + 0.3) / 2, 0.3)
  door.add(overdoor)

  // posters for works that don't hang in the hall, made only when a door shows one
  const extraPosters = new Map()
  const posterOf = (p) => {
    const pi = projects.indexOf(p)
    if (pi >= 0) return posterTextures[pi]
    if (!extraPosters.has(p)) extraPosters.set(p, createPosterTextures([p], manager, renderer)[0])
    return extraPosters.get(p)
  }
  const saveData = !!(navigator.connection && navigator.connection.saveData)
  const foyer = createFoyer({
    door, works, wings: WINGS, posterOf, renderer, manager, lowPower, reducedMotion,
    onBuilt: () => (renderer.shadowMap.needsUpdate = true),
    playVideo: !lowPower && !reducedMotion && !saveData,
    doorW: DOOR_W, doorH: DOOR_H,
  })
  // a label that follows the pointer over the foyer's works
  const tipEl = document.createElement('div')
  tipEl.className = 'foyer-tip'
  tipEl.setAttribute('aria-hidden', 'true')
  tipEl.hidden = true
  document.body.appendChild(tipEl)

  // ---------- theme (cross-fades between palettes) ----------
  const COLOR_KEYS = ['bg', 'wall', 'floor', 'stone', 'props', 'iron', 'sun', 'guide', 'brass', 'cast', 'mat', 'bevel', 'panel', 'groove']
  const NUM_KEYS = ['tint', 'shadow', 'pool', 'shaft', 'dust', 'floorOverlay', 'patch', 'day', 'fogNear', 'fogFar']
  const cur = { c: {}, n: {} }
  COLOR_KEYS.forEach((k) => (cur.c[k] = new THREE.Color(PALETTES.light[k])))
  NUM_KEYS.forEach((k) => (cur.n[k] = PALETTES.light[k]))
  let themeTween = null

  function applyPalette() {
    const { c, n } = cur
    renderer.setClearColor(c.bg)
    scene.fog.color.copy(c.bg)
    scene.fog.near = n.fogNear
    scene.fog.far = n.fogFar
    hall.setPalette(c, n)
    overdoorMat.color.copy(c.wall).multiplyScalar(0.97)
    for (const p of shafts) p.material.color.copy(c.sun)
    floorMat.color.copy(c.floor)
    floorMat.opacity = n.floorOverlay
    goldMat.color.copy(c.brass)
    brassMat.color.copy(c.brass)
    brassBackMat.color.copy(c.brass)
    matMat.color.copy(c.mat)
    bevelMat.color.copy(c.bevel)
    for (const paint of Object.values(wingPaint)) {
      paint.front.color.copy(c.panel).lerp(paint.tint, n.tint)
      paint.back.color.copy(paint.front.color)
    }
    archways.setColors(c.wall, c.brass)
    grooveMat.color.copy(c.groove)
    grooveBackMat.color.copy(c.groove)
    guideMat.color.copy(c.guide)
    shadowMat.opacity = n.shadow
    mascots.setPalette(c.cast, n.shadow * 1.3)
    poolMat.opacity = n.pool
    poolMat.visible = n.pool > 0.01
    dustMat.opacity = n.dust
  }

  function setTheme(name, animate = false) {
    const to = PALETTES[name]
    if (!animate || reducedMotion) {
      COLOR_KEYS.forEach((k) => cur.c[k].set(to[k]))
      NUM_KEYS.forEach((k) => (cur.n[k] = to[k]))
      themeTween = null
      applyPalette()
      return
    }
    themeTween = {
      t: 0,
      fromC: Object.fromEntries(COLOR_KEYS.map((k) => [k, cur.c[k].clone()])),
      fromN: { ...cur.n },
      toC: Object.fromEntries(COLOR_KEYS.map((k) => [k, new THREE.Color(to[k])])),
      toN: to,
    }
  }

  function stepTheme(dt) {
    if (!themeTween) return
    const tw = themeTween
    tw.t = Math.min(1, tw.t + dt / 0.7)
    const e = tw.t * tw.t * (3 - 2 * tw.t)
    COLOR_KEYS.forEach((k) => cur.c[k].lerpColors(tw.fromC[k], tw.toC[k], e))
    NUM_KEYS.forEach((k) => (cur.n[k] = tw.fromN[k] + (tw.toN[k] - tw.fromN[k]) * e))
    applyPalette()
    if (tw.t >= 1) themeTween = null
  }

  // ---------- layout ----------
  let width = 1
  let height = 1
  let viewIn = 5 // how far before a work the visitor stops to look at it (inner / outer wall)
  let viewOut = 4
  let lean = 0 // narrow screens turn toward the current work
  let closeDist = 3 // distance when standing in front of a work
  let mirrorScale = 0.5
  let slotPx = 300 // pointer pixels per work (for drag)
  function layout() {
    width = container.clientWidth || window.innerWidth
    height = container.clientHeight || window.innerHeight
    const aspect = width / height
    renderer.setSize(width, height, false)
    camera.aspect = aspect
    camera.fov = aspect < 0.8 ? 68 : 58
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const halfH = Math.atan(tanV * aspect)
    lean = aspect < 1 ? THREE.MathUtils.lerp(0.1, 0.3, clamp01((1 - aspect) / 0.5)) : 0
    const viewAngle = THREE.MathUtils.clamp(halfH * 0.5 + lean, 0.3, 0.62)
    // the walking line is off-centre, so each wall needs its own stopping distance for the same view
    const tanA = Math.tan(viewAngle)
    // never stand so far back that the previous work (on the other wall) is still in front of you
    const maxView = SPACING - 2.2
    viewIn = THREE.MathUtils.clamp((PATH_R - RI - STANDOFF) / tanA, 4, maxView)
    viewOut = THREE.MathUtils.clamp((RO - STANDOFF - PATH_R) / tanA, 3.5, maxView)
    closeDist = Math.max(FRAME_H / (2 * tanV * 0.56), FRAME_W / (2 * tanV * aspect * 0.86))
    slotPx = THREE.MathUtils.clamp(Math.min(width, height) * 0.55, 160, 480)
    camera.updateProjectionMatrix()
    if (reflector) {
      const pr = renderer.getPixelRatio() * mirrorScale
      reflector.getRenderTarget().setSize(Math.round(width * pr), Math.round(height * pr))
    }
  }
  window.addEventListener('resize', layout)

  // ---------- motion state ----------
  let offset = 0
  let target = 0
  let dolly = 0 // 0 = walking, 1 = standing right in front of the current work
  let dollyTween = null
  let intro = { u: 0, dur: 2.8, playing: false } // 0 = waiting in the foyer, 1 = inside
  let sideEntry = null // walking through a side door: { t, walk, slot, from, to, lookFrom, lookTo }
  let veil = 0 // the dip to the hall's colour between a side door and its wing (0 = clear)
  let veilFade = false
  let veilColor = null // a colour for the dip other than the hall's (the Arena's slate)
  const tilt = { yaw: 0, pitch: 0 }
  let interactive = true
  let lastWheel = 0
  let dragging = false
  let currentPi = -1
  let hovered = -1
  let hoveredMascot = -1 // the slot of the mascot under the pointer
  let arrivalWaiters = []

  const nearestSlotDelta = (slot) => {
    let d = mod(slot - Math.round(offset), SLOTS)
    if (d > SLOTS / 2) d -= SLOTS
    return d
  }

  function goTo(delta) {
    target = Math.round(target) + delta
    emit('interact')
  }

  /** The copy of a wing's first frame nearest the doorway, as a walking offset (may be negative). */
  function wingStartSlot(wing) {
    let best = null
    for (const b of boundaries) {
      if (b.ahead.wing.id !== wing) continue
      const d = b.slot > SLOTS / 2 ? b.slot - SLOTS : b.slot
      if (best === null || Math.abs(d) < Math.abs(best)) best = d
    }
    return best ?? Math.max(0, projects.findIndex((p) => p.wing === wing))
  }

  function goToProject(pi) {
    // pick the copy of this project nearest to where we are
    const here = Math.round(target)
    let best = null
    for (let s = pi; s < SLOTS; s += N) {
      let d = mod(s - here, SLOTS)
      if (d > SLOTS / 2) d -= SLOTS
      if (best === null || Math.abs(d) < Math.abs(best)) best = d
    }
    target = here + best
    return new Promise((resolve) => arrivalWaiters.push(resolve))
  }

  // ---------- input ----------
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const hallTargets = [...hitTargets, ...mascots.hitTargets]
  /** What's under the pointer: a work's { slot }, or { slot, mascot } for the mascot beside it. */
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(hallTargets, false).find((h) => slots[h.object.userData.slot].group.visible)
    return hit && hit.distance < 30 ? hit.object.userData : null
  }
  function showTip(label, clientX, clientY) {
    tipEl.hidden = !label
    if (!label) return
    tipEl.replaceChildren(Object.assign(document.createElement('strong'), { textContent: label.title }), Object.assign(document.createElement('span'), { textContent: label.sub }))
    moveTip(clientX, clientY)
  }
  const moveTip = (x, y) => (tipEl.style.translate = `${Math.round(x + 16)}px ${Math.round(y + 18)}px`)
  /** Point at something in the hall (null for nothing). */
  function setHover(hit, clientX, clientY) {
    const mascot = hit?.mascot ? hit.slot : -1
    if (mascot !== hoveredMascot) {
      hoveredMascot = mascot
      showTip(hit?.mascot && mascots.labelOf(hit.mascot), clientX, clientY)
    } else if (mascot >= 0) moveTip(clientX, clientY)
    hovered = hit && !hit.mascot ? hit.slot : -1
    canvas.style.cursor = hit ? 'pointer' : ''
  }

  // in the foyer, before entering: each wing's door, and each work on the centerpiece, can be pointed at and picked
  let foyerPickable = false
  let foyerHover = null // the hit's userData: { wing } for a door, { wing, slug } for a work
  const inFoyer = () => foyerPickable && intro.u === 0 && !intro.playing && !sideEntry
  function pickFoyer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(foyer.hitTargets, false)[0]
    return hit ? hit.object.userData : null
  }
  const hitKey = (h) => (h ? `${h.wing}/${h.slug || ''}` : '')
  function setFoyerHover(hit, clientX, clientY) {
    if (hitKey(hit) !== hitKey(foyerHover)) {
      foyerHover = hit && { ...hit }
      foyer.setHover(foyerHover)
      canvas.style.cursor = hit ? 'pointer' : ''
      const label = hit && foyer.labelOf(hit)
      showTip(label, clientX, clientY)
    }
    if (!tipEl.hidden && clientX !== undefined) moveTip(clientX, clientY)
  }
  canvas.addEventListener('click', (e) => {
    if (!inFoyer()) return
    // the carousel may have coasted on under a still mouse: go to the work the label names
    const hit = e.pointerType === 'mouse' && !tipEl.hidden ? foyerHover : pickFoyer(e.clientX, e.clientY)
    if (hit) emit('foyerPick', hit.wing, hit.slug || null)
  })

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!interactive) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit
      target += THREE.MathUtils.clamp(d, -120, 120) * 0.0032
      lastWheel = performance.now()
      emit('interact')
    },
    { passive: false },
  )

  let down = null
  let velocity = 0
  canvas.addEventListener('pointerdown', (e) => {
    if (!interactive || e.button > 0) return
    canvas.setPointerCapture(e.pointerId)
    down = { x: e.clientX, y: e.clientY, t: performance.now(), last: 0, lastT: performance.now(), startTarget: target, axis: null }
    velocity = 0
  })
  canvas.addEventListener('pointermove', (e) => {
    if (down) {
      const dx = e.clientX - down.x
      const dy = e.clientY - down.y
      if (!dragging && Math.hypot(dx, dy) > 6) {
        dragging = true
        down.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        canvas.classList.add('is-dragging')
        setHover(null)
        emit('interact')
      }
      if (dragging) {
        // swipe up or drag left = walk forward
        const along = down.axis === 'x' ? dx : dy
        target = down.startTarget - along / slotPx
        const now = performance.now()
        const dt = Math.max(1, now - down.lastT)
        const v = (-(along - down.last) / slotPx / dt) * 1000
        velocity = velocity * 0.7 + v * 0.3
        down.last = along
        down.lastT = now
      }
      return
    }
    if (inFoyer()) return setFoyerHover(pickFoyer(e.clientX, e.clientY), e.clientX, e.clientY)
    if (!interactive) return
    setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY)
  })
  const endDrag = (e) => {
    if (!down) return
    const wasDrag = dragging
    const quick = performance.now() - down.t < 500
    dragging = false
    canvas.classList.remove('is-dragging')
    if (wasDrag) {
      target = Math.round(target + THREE.MathUtils.clamp(velocity * 0.22, -4, 4))
    } else if (e.type === 'pointerup' && quick) {
      const hit = pick(e.clientX, e.clientY)
      if (hit?.mascot) {
        mascots.poke(hit.slot)
        emit('mascot', hit.mascot)
      } else if (hit) {
        const d = nearestSlotDelta(hit.slot)
        if (d === 0) emit('open', slots[hit.slot].pi)
        else goTo(d - (Math.round(target) - Math.round(offset)))
      }
    }
    down = null
  }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)
  canvas.addEventListener('pointerleave', () => {
    if (inFoyer()) setFoyerHover(null)
    else if (!down) setHover(null)
  })

  window.addEventListener('keydown', (e) => {
    if (!interactive || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (k === 'ArrowRight' || k === 'ArrowUp' || k === 'd' || k === 'w') goTo(1)
    else if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'a' || k === 's') goTo(-1)
    else if (k === 'Enter' && document.activeElement === document.body) emit('open', currentPi)
    else return
    e.preventDefault()
  })

  // in the foyer the visitor leans after the pointer, so the windows and the statue slide past each other
  const peek = { x: 0, y: 0, toX: 0, toY: 0 }
  if (!reducedMotion && matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      peek.toX = (e.clientX / window.innerWidth) * 2 - 1
      peek.toY = 1 - (e.clientY / window.innerHeight) * 2
    })
  }

  // ---------- camera ----------
  const walkPos = new THREE.Vector3()
  const walkLook = new THREE.Vector3()
  const camPos = new THREE.Vector3()
  const camLook = new THREE.Vector3()
  const framePos = new THREE.Vector3()
  const pathAngle = (off) => {
    const w = (1 + Math.cos(Math.PI * off)) / 2 // 1 at inner-wall works, 0 at outer-wall works
    return off * STEP - (viewOut + (viewIn - viewOut) * w) / PATH_R
  }

  function walkPose(off) {
    const th = pathAngle(off)
    onRing(PATH_R, th, EYE, walkPos)
    onRing(PATH_R, th + LOOK_AHEAD / PATH_R, EYE + 0.15, walkLook)
  }

  /** From the foyer, through the door, then turn right and walk to the first work. */
  function introPose(u, time) {
    const k1 = easeInOut(clamp01(u / 0.62))
    const k2 = easeInOut(clamp01((u - 0.3) / 0.7))
    const kl = easeInOut(clamp01((u - 0.28) / 0.6))
    const r = THREE.MathUtils.lerp(RO + FOYER_DEPTH, PATH_R, k1)
    const th = THREE.MathUtils.lerp(THETA_DOOR, pathAngle(offset), k2)
    onRing(r, th, EYE, camPos)
    onRing(r - 12, th, EYE + (width < height ? 1.3 : 1.35), v1) // looking in through the door, a little upward (less on portrait)
    onRing(PATH_R, th + LOOK_AHEAD / PATH_R, EYE + 0.15, v2) // looking along the hall
    camLook.lerpVectors(v1, v2, kl)
    // a slow idle sway while waiting outside
    const idle = (1 - k1) * (reducedMotion ? 0 : 1)
    tangent(THETA_DOOR, v3)
    // a phone only sees the door, so there the view looks around: to the Toolbox and the queen, back, to the Arena
    if (width < height * 0.8) {
      const turn = -Math.sin(Math.max(0, time - 4) * 0.26)
      camLook.addScaledVector(v3, turn * (turn < 0 ? 7.6 : 5) * idle)
    }
    camPos.addScaledVector(v3, (Math.sin(time * 0.25) * 0.14 + peek.x * 0.75) * idle)
    camPos.y += (Math.sin(time * 0.4) * 0.03 + peek.y * 0.3) * idle
    return kl
  }

  let leaving = null // the view is dipping on the way out to the foyer; called once you're there
  /** Back to where the visit began, whatever was going on inside. */
  function standOutside() {
    intro.u = 0
    intro.playing = false
    sideEntry = null
    offset = target = 0 // the way in ends at No. 01
    down = null // let go of a drag
    dragging = false
    canvas.classList.remove('is-dragging')
    velocity = 0
    dolly = 0
    dollyTween = null
    arrivalWaiters = [] // whoever was walking to a work isn't any more
    foyerHover = null
    foyer.setHover(null)
  }

  // works, lamps and light shafts the facade hides from the foyer: skipped until you walk in
  const behindWall = []
  {
    const ball = new THREE.Box3()
    const mid = new THREE.Vector3()
    for (const o of scene.children) {
      if (o === door || o.isLight || o.isPoints) continue
      ball.setFromObject(o)
      if (ball.getSize(mid).length() < 14 && ball.getCenter(mid).sub(doorAt).setY(0).length() > 11) behindWall.push(o)
    }
  }
  let wasOutside = null
  let culledAt = -1
  const VISIBLE = 6 // works further round than this are hidden by the inner wall
  const hungSet = new Set(hung.flat())

  // ---------- loop ----------
  const clock = new THREE.Clock()
  let running = true
  const covers = new Set() // what fills the screen over the hall
  let covered = 0 // the time to stop drawing at
  // the foyer can only be seen from the hall through the doorway (or its reflection in the floor)
  const doorway = new THREE.Box3()
  for (const s of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) doorway.expandByPoint(door.localToWorld(new THREE.Vector3(s * (DOOR_W / 2 + 0.3), y * (DOOR_H + 0.3), z)))
  const viewFrustum = new THREE.Frustum()
  const viewMatrix = new THREE.Matrix4()
  function seesFoyer() {
    if (intro.u < 1) return true
    const round = Math.abs(mod(offset + SLOTS / 2, SLOTS) - SLOTS / 2)
    if (round > VISIBLE + 1) return false
    camera.updateMatrixWorld()
    return viewFrustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(doorway)
  }
  let time = 0

  let foyerNear = null
  function frame() {
    if (!running) return
    requestAnimationFrame(frame)
    const rawDt = Math.min(clock.getDelta(), 0.25) // real time, for tweens (stays correct at low fps)
    const dt = Math.min(rawDt, 0.05) // clamped, for spring/easing stability
    const now = performance.now()
    time += rawDt

    if (!dragging && now - lastWheel > 170) target = Math.round(target)
    const k = 1 - Math.exp(-dt * (reducedMotion ? 30 : 4.2))
    offset += (target - offset) * k
    if (Math.abs(target - offset) < 0.0005) offset = target

    const centerSlot = mod(Math.round(offset), SLOTS)
    const pi = slots[centerSlot].pi
    if (pi !== currentPi) {
      currentPi = pi
      emit('center', pi)
    }
    if (arrivalWaiters.length && Math.abs(target - offset) < 0.02) {
      arrivalWaiters.forEach((r) => r(pi))
      arrivalWaiters = []
    }

    if (dollyTween) {
      dollyTween.t = Math.min(1, dollyTween.t + rawDt / dollyTween.dur)
      dolly = dollyTween.from + (dollyTween.to - dollyTween.from) * easeInOut(dollyTween.t)
      if (dollyTween.t >= 1) {
        const done = dollyTween.done
        dollyTween = null
        done()
      }
    }
    stepTheme(rawDt)
    const drawing = !(covered && now > covered) // the walk goes on under a page that hides it, unseen
    foyer.update(rawDt, intro.u < 1)
    if (!reducedMotion) hall.setTime(time)
    // from outside, the hall's own mirrored floor is a sliver through the door: not worth drawing the scene again for
    const outside = intro.u === 0
    if (outside !== wasOutside || centerSlot !== culledAt) {
      wasOutside = outside
      culledAt = centerSlot
      hung.forEach((parts, s) => {
        const d = mod(s - centerSlot, SLOTS)
        for (const o of parts) o.visible = Math.min(d, SLOTS - d) <= VISIBLE
      })
      if (reflector) {
        reflector.visible = !outside
        floorMat.opacity = outside ? 1 : cur.n.floorOverlay
      }
      hall.lookFrom(centerSlot * STEP, (VISIBLE + 1) * STEP)
      shafts.forEach((p, s) => {
        const d = mod(s - centerSlot, SLOTS)
        p.visible = Math.min(d, SLOTS - d) <= VISIBLE + 1
      })
      if (outside) for (const o of behindWall) o.visible = false
      else for (const o of behindWall) if (!hungSet.has(o) && !shafts.includes(o)) o.visible = true
    }
    if (intro.playing && intro.u < 1) intro.u = Math.min(1, intro.u + rawDt / intro.dur)

    // hover lift
    for (const sl of slots) {
      const want = sl.s === hovered && interactive ? 1 : 0
      sl.hover += (want - sl.hover) * (1 - Math.exp(-dt * 10))
      sl.art.scale.setScalar(1 + sl.hover * 0.035)
      sl.art.position.z = sl.hover * 0.1
    }

    // camera: walking pose, blended toward standing in front of the current work (dolly)
    const ease = 1 - Math.exp(-dt * 2.6)
    peek.x += (peek.toX - peek.x) * ease
    peek.y += (peek.toY - peek.y) * ease
    let inside = 1
    if (sideEntry) {
      // up to the side door and into its niche, the view dipping as you reach the threshold
      const se = sideEntry
      se.t = Math.min(1, se.t + rawDt / se.walk)
      camPos.lerpVectors(se.from, se.to, easeInOut(se.t))
      camLook.lerpVectors(se.lookFrom, se.lookTo, easeInOut(clamp01(se.t * 1.5)))
      veil = se.view ? 0 : se.screen ? smooth(0.86, 1, se.t) : smooth(0.55, 0.97, se.t)
      inside = 0
      if (se.t >= 1 && se.view) {
        // standing exactly where the room begins: hold still while it fades in over this same view
        if (!se.linger) emit('through', se.wing)
        se.linger = (se.linger || 0) + rawDt
      }
      if (se.t >= 1 && (!se.view || se.linger > 0.6)) {
        // through: stand at the wing's first work and let the view come back (a wing that doesn't
        // hang in the hall keeps the view dipped and takes over from here, see reveal())
        offset = target = se.slot
        intro.u = 1
        sideEntry = null
        veilFade = !se.hold
        if (se.hold && !se.view) emit('through', se.wing)
        if (se.arrive !== undefined) emit('arrived', se.arrive)
        walkPose(offset)
        camPos.copy(walkPos)
        camLook.copy(walkLook)
      }
    } else if (intro.u < 1) {
      inside = introPose(intro.u, time)
    } else {
      walkPose(offset)
      const sl = slots[centerSlot]
      sl.group.getWorldPosition(framePos)
      v1.copy(framePos).addScaledVector(sl.face, closeDist)
      v1.y = FRAME_Y - 0.05
      camPos.lerpVectors(walkPos, v1, dolly)
      camLook.lerpVectors(walkLook, framePos, dolly)
    }
    camera.position.copy(camPos)
    camera.lookAt(camLook)
    if (leaving) {
      veil = Math.min(1, veil + rawDt / 0.4)
      if (veil === 1) {
        const arrive = leaving
        leaving = null
        standOutside() // seen from the next frame on
        veilFade = true
        arrive()
      }
    } else if (veilFade) {
      veil = Math.max(0, veil - rawDt / 0.6)
      if (veil === 0) {
        veilFade = false
        veilColor = null
      }
    }
    veilEl.style.opacity = veil.toFixed(3)
    veilEl.style.backgroundColor = veilColor || '#' + cur.c.bg.getHexString()
    // narrow screens lean toward the side the current work hangs on; a little lag-yaw while walking
    const free = inside * (1 - dolly)
    const leanNow = lean * Math.cos(Math.PI * offset)
    const lag = THREE.MathUtils.clamp((target - offset) * 0.025, -0.05, 0.05)
    camera.rotateY((leanNow - lag + tilt.yaw) * free)
    camera.rotateX(tilt.pitch * free)

    if (!drawing) return
    // you've walked up to a work once you've all but stopped in front of it
    const standing = intro.u === 1 && !dragging && Math.abs(target - offset) < 0.12 && target === Math.round(target)
    mascots.update(rawDt, time, camera, standing ? centerSlot : -1, interactive ? hoveredMascot : -1)
    // light shafts fade as you walk through them
    for (const p of shafts) {
      p.material.opacity = cur.n.shaft * smooth(1.2, 6, p.position.distanceTo(camPos))
    }
    // dust wraps around the visitor
    for (let i = 0; i < DUST; i++) {
      const a = dustSeed[i * 4]
      const b = dustSeed[i * 4 + 1]
      const c = dustSeed[i * 4 + 2]
      const ph = dustSeed[i * 4 + 3] * 10
      const wrap = (base, cam) => cam + mod(base - cam, DUST_BOX) - DUST_BOX / 2
      dustPos[i * 3] = wrap(a * DUST_BOX + Math.sin(time * 0.2 + ph) * 0.3, camPos.x)
      dustPos[i * 3 + 1] = mod(b * HALL_H + time * 0.05 + ph, HALL_H)
      dustPos[i * 3 + 2] = wrap(c * DUST_BOX + Math.cos(time * 0.17 + ph) * 0.3, camPos.z)
    }
    dustGeo.attributes.position.needsUpdate = true

    adaptQuality(rawDt) // before drawing: a change of size clears the canvas
    const near = intro.u < 0.5
    if (near !== foyerNear) foyer.setNear((foyerNear = near))
    foyer.setShown(seesFoyer())
    scene.updateMatrixWorld()
    renderer.render(scene, camera)
  }

  // get the hall ready while the visitor stands in the foyer, a little at a time, so that nothing has
  // to be uploaded or compiled on the way in
  let warm = false
  async function warmUp() {
    const pause = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 200 }) : setTimeout(r, 30)))
    try {
      await renderer.compileAsync(scene, camera)
      for (const tex of posterTextures) {
        await pause()
        for (let i = 0; i < 40 && !tex.image; i++) await new Promise((r) => setTimeout(r, 100)) // still downloading
        if (tex.image) renderer.initTexture(tex)
      }
    } finally {
      warm = true
    }
  }

  // adaptive quality: if the device struggles, take what shows least first: a softer reflection, then
  // a little resolution, and only then the reflection itself
  let perfFrames = 0
  let perfTime = 0
  let perfLevel = 0
  let inHall = false
  const fullRatio = renderer.getPixelRatio()
  function adaptQuality(dt) {
    if (inHall !== intro.u >= 1) {
      // the hall is far lighter to draw than the foyer, so it starts again at full quality
      inHall = !inHall
      perfFrames = perfTime = 0
      if (perfLevel === 1 || perfLevel === 2) {
        perfLevel = 0
        for (const m of [reflector, foyer.mirror]) if (m) m.every = 2
        mirrorScale = 0.5
        renderer.setPixelRatio(fullRatio)
        layout()
      }
    }
    if (!warm || perfLevel >= 4 || document.hidden) return
    // gaps this long mean the browser is throttling us (background/occluded window), not a slow GPU
    if (dt > 0.2) {
      perfFrames = 0
      perfTime = 0
      return
    }
    perfFrames++
    perfTime += dt
    if (perfFrames < 60) return
    const avg = perfTime / perfFrames
    perfFrames = 0
    perfTime = 0
    if (avg < (perfLevel < 2 ? 1 / 50 : 1 / 36)) return // the first two steps hardly show, so they come early
    perfLevel++
    if (perfLevel === 1) {
      for (const m of [reflector, foyer.mirror]) if (m) m.every = 3
      mirrorScale = 0.36
      layout()
    } else if (perfLevel === 2) {
      renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.85))
      layout()
    } else if (perfLevel === 3 && (reflector || foyer.hasReflection)) {
      if (reflector) {
        scene.remove(reflector)
        reflector.dispose()
        reflector = null
        floorMat.transparent = false
        floorMat.needsUpdate = true
      }
      foyer.dropReflection()
    } else {
      perfLevel = 4
      renderer.setPixelRatio(1)
      layout()
    }
  }

  // ---------- public api ----------
  const corner = new THREE.Vector3()
  return {
    canvas,
    get slotCount() {
      return SLOTS
    },
    get current() {
      return currentPi
    },
    /** Which of the ring's frames you're standing at (a work hangs in several places). */
    get currentSlot() {
      return mod(Math.round(offset), SLOTS)
    },
    on(type, fn) {
      listeners[type].push(fn)
    },
    /**
     * Compile the shaders before the first frame, off the main thread: drawing without this froze the
     * page for seconds. Waits a little for the statue and the TV, whose shaders come with them.
     */
    async prepare() {
      layout()
      const within = (ms, job) => Promise.race([job, new Promise((r) => setTimeout(r, ms))])
      await within(12000, (async () => {
        await Promise.all([renderer.compileAsync(scene, camera), within(4000, foyer.built)])
        await renderer.compileAsync(scene, camera)
        // hand over the pictures that have arrived, a few at a time, instead of all in the first frame
        const pictures = new Set()
        scene.traverse((o) => {
          for (const m of [o.material].flat()) for (const k in m || {}) if (m[k]?.isTexture && !m[k].isRenderTargetTexture && !m[k].isVideoTexture) pictures.add(m[k])
        })
        let since = performance.now()
        for (const tex of pictures) {
          if (tex.image) renderer.initTexture(tex)
          if (performance.now() - since < 30) continue
          await new Promise((r) => setTimeout(r))
          since = performance.now()
        }
      })())
    },
    start() {
      layout()
      clock.start()
      frame()
      warmUp().catch(() => {}) // only a head start: whatever is missing is made when it's first drawn
    },
    stop() {
      running = false
    },
    setTheme,
    /** Stop drawing while something opaque covers the whole screen (once it has faded in). */
    setCovered(v, by = 'arena') {
      const was = covers.size
      if (v) covers.add(by)
      else covers.delete(by)
      if (!covers.size) covered = 0
      else if (!was) covered = performance.now() + 900
    },
    get isCovered() {
      return covers.size > 0 && performance.now() > covered
    },
    next: () => goTo(1),
    prev: () => goTo(-1),
    goToProject,
    /** Free to walk about: nothing is open over the hall, and no walk in or out is under way. */
    get interactive() {
      return interactive
    },
    setInteractive(v) {
      interactive = v
      if (!v) setHover(null)
    },
    /** Let the works on the foyer wall be pointed at and clicked (once the entrance is ready). */
    setFoyerPickable(v) {
      foyerPickable = v
      if (!v) setFoyerHover(null)
    },
    setTilt(yaw, pitch) {
      tilt.yaw = yaw
      tilt.pitch = pitch
    },
    /**
     * Walk in from the foyer. The main door (or no wing) goes through the doorway to No. 01; a side
     * door walks up to that door and through it, the view dips, and you're at the wing's first work.
     * A wing with no works in the hall (the Arena) stops at the dip and emits 'through' instead:
     * call reveal() to let the hall show (you're then standing at No. 01).
     */
    playIntro(dur = 2.8, wing = null) {
      setFoyerHover(null)
      const sideDoor = wing && foyer.sideDoors[wing]
      if (sideDoor) {
        const hold = !projects.some((p) => p.wing === wing)
        const slot = hold ? 0 : wingStartSlot(wing)
        veilColor = sideDoor.veil || null
        if (reducedMotion) {
          offset = target = slot
          intro.u = 1
          if (hold) {
            veil = 1
            emit('through', wing)
          }
          return
        }
        const sc = sideDoor.screen
        const view = sideDoor.view?.(width, height)
        let to, lookTo
        if (view) {
          // up to the glass, to where the room's own view starts; its lights come up on the way
          const d = view.tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
          to = door.localToWorld(new THREE.Vector3(view.x, view.y, view.z + d))
          lookTo = door.localToWorld(new THREE.Vector3(view.x, view.y, view.z))
          foyer.setHover({ wing })
        } else if (sc) {
          // sit down at the screen, close enough that it fills the view whatever its shape
          const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
          const d = Math.min(sc.h / 2 / tanV, sc.w / 2 / (tanV * camera.aspect)) * 0.96
          to = door.localToWorld(new THREE.Vector3(sc.x, sc.y, sc.z + d))
          lookTo = door.localToWorld(new THREE.Vector3(sc.x, sc.y, sc.z))
        } else {
          to = door.localToWorld(new THREE.Vector3(sideDoor.x, EYE, sideDoor.threshold))
          lookTo = door.localToWorld(new THREE.Vector3(sideDoor.x, EYE + 0.15, sideDoor.back))
        }
        sideEntry = {
          hold,
          wing,
          screen: !!sc,
          view: !!view,
          t: 0,
          walk: sc || view ? Math.max(1.6, dur * 0.9) : Math.max(1.2, dur * 0.55),
          slot,
          from: camPos.clone(),
          lookFrom: camLook.clone(),
          to,
          lookTo,
        }
        return
      }
      if (wing && !projects.some((p) => p.wing === wing)) {
        // a room with no door in the foyer: straight to it
        intro.u = 1
        veil = 1
        emit('through', wing)
        return
      }
      if (reducedMotion) {
        intro.u = 1
        return
      }
      intro.dur = dur
      intro.playing = true
    },
    /** Walk in on a link to one work: through the main door, the view dips, and you're at it. Emits 'arrived'. */
    playIntroTo(pi, dur = 1.5) {
      setFoyerHover(null)
      const slot = projects[pi] && [pi, pi - N].reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))
      if (reducedMotion) {
        offset = target = slot
        intro.u = 1
        setTimeout(() => emit('arrived', pi))
        return
      }
      sideEntry = {
        slot,
        arrive: pi,
        t: 0,
        walk: dur,
        from: camPos.clone(),
        lookFrom: camLook.clone(),
        to: door.localToWorld(new THREE.Vector3(0, EYE, 0.4)),
        lookTo: door.localToWorld(new THREE.Vector3(0, EYE + 0.15, -6)),
      }
    },
    /** Go back out to the foyer: the view dips and you're there. `cut`: at once, behind a page that hides it. */
    toFoyer({ cut = false } = {}) {
      if (cut || reducedMotion) {
        standOutside()
        veil = 0
        veilFade = false
        veilColor = null
        return Promise.resolve()
      }
      veilColor = '#0b0a0c' // the night outside
      return new Promise((done) => (leaving = done))
    },
    /** Fade back in from a held dip (after a side door that doesn't lead into the hall). */
    reveal() {
      if (veil > 0) veilFade = true
    },
    /** Walk up to (1) or back from (0) the current work. */
    dollyTo(to, dur = 0.7) {
      if (reducedMotion) dur = 0.01
      return new Promise((done) => {
        dollyTween = { from: dolly, to, t: 0, dur, done }
      })
    },
    /** Screen rect of the current work's poster. */
    centerRect() {
      const sl = slots[mod(Math.round(offset), SLOTS)]
      sl.poster.updateWorldMatrix(true, false)
      camera.updateMatrixWorld() // it may have moved unseen, under a page
      const rect = canvas.getBoundingClientRect()
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        corner.set((x * FRAME_W) / 2, (y * FRAME_H) / 2, 0).applyMatrix4(sl.poster.matrixWorld).project(camera)
        const sx = rect.left + ((corner.x + 1) / 2) * rect.width
        const sy = rect.top + ((1 - corner.y) / 2) * rect.height
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx)
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy)
      }
      return { left: minX, top: minY, width: maxX - minX, height: maxY - minY }
    },
    /** Floor plan of the hall, for the Index: where each work hangs. */
    plan() {
      return {
        slots: SLOTS,
        works: N,
        inner: RI,
        outer: RO,
        door: { angle: THETA_DOOR, width: DOOR_W },
        positions: slots.map((sl) => ({ slot: sl.s, pi: sl.pi, angle: sl.s * STEP, inner: sl.inner })),
        // each stretch of the ring that one wing fills, from archway to archway
        wings: boundaries.map((b, i) => {
          const next = boundaries[(i + 1) % boundaries.length]
          const end = next.slot > b.slot ? next.slot : next.slot + SLOTS
          return { id: b.ahead.wing.id, from: b.th, to: (end - 0.5) * STEP }
        }),
        archways: boundaries.map((b) => b.th),
      }
    },
    // hooks for later modules
    _internals: { scene, slots, posterMats, posterTextures, renderer, camera, FRAME_W, FRAME_H, BORDER, R: RC },
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}
