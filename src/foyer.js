// The entrance foyer outside the hall: a museum at night, with tall arched windows and a glass roof
// looking out on a moonlit sea (see foyerSky.js), lit for real by the moon, the chandeliers and the
// television. A doorway per wing. The main door
// (the first wing) opens straight into the hall under the show's title; the door on the right opens
// onto the Arena's computer station (see foyerWings.js); on the left stands the Toolbox's vending
// machine (see foyerToolbox.js). In the bay beyond it a marble queen carries a TV over a turning
// carousel of every work (see foyerCenterpiece.js).
// A rope line, chandeliers and a polished floor.
// Everything is drawn in the door's local space: x along the wall, y up, z out toward the visitor.
import * as THREE from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import titleFont from './fonts/gentilis-title.json'
import { canvasTexture, spillTexture } from './materials.js'
import { lit, matte, roomEnvironment } from './pbr.js'
import { mergeStill, UNREFLECTED } from './merge.js'
import { createMirror } from './mirror.js'
import { skyMaterial, archPoints, archWindow, moonShaft } from './foyerSky.js'
import { chandelier, column, urn, runner, coffers } from './foyerDecor.js'
import { arenaStation } from './foyerWings.js'
import { toolboxStation } from './foyerToolbox.js'
import { TOOLBOX_HOLE } from './toolboxMachine.js'
import { centerpiece } from './foyerCenterpiece.js'

const HALF_W = 12
const DEPTH = 14
const HEIGHT = 7.5
const WALL_Z = 0.75 // the facade, just outside the hall's outer wall

// a door either side of the main one (the Arena's is a shallow alcove), the centerpiece out beyond the left one
const SIDE_X = 5.2 // centre of a side door, from the main door
const PIECE_X = -7.75 // the centerpiece, standing out from the wall
const PIECE_Z = 2.1
const SIDE_W = 1.8
const SIDE_H = 3.1
const NICHE = 0.72 // how deep the alcove goes: any deeper and it would show through the hall's wall
// the windows: a tall one behind the centerpiece and one to match it, a fanlight over each side door
const WINDOWS = [
  { x: -8.9, w: 2.9, sill: 0.62, spring: 4.1, rows: 4 },
  { x: 8.9, w: 2.9, sill: 0.62, spring: 4.1, rows: 4 },
  { x: -SIDE_X, w: 2.3, sill: 4.5, spring: 4.62, rows: 1 },
  { x: SIDE_X, w: 2.3, sill: 4.5, spring: 4.62, rows: 1 },
]
const MOONFALL = new THREE.Vector3(0.4, -0.74, 0.86).normalize() // the way the moonlight falls through them

const glowTexture = () =>
  canvasTexture(128, 256, (ctx) => {
    // a wall light's wash: an upright ellipse, brightest at the lamp
    ctx.translate(64, 128)
    ctx.scale(1, 2)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
    g.addColorStop(0, 'rgba(255,255,255,0.85)')
    g.addColorStop(0.3, 'rgba(255,255,255,0.3)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(-64, -64, 128, 128)
  })

/** The line under the show's title, lettered on the plaster like gallery vinyl. */
function drawSub(ctx, w, h, sub) {
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(240, 228, 206, 0.85)'
  ctx.font = '400 84px Newsreader, Georgia, serif'
  ctx.fillText(sub, w / 2, h / 2)
}

/** The main door's wing, cut into the marble frieze over the columns. */
function drawFrieze(ctx, w, h, text) {
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '500 120px Archivo, sans-serif'
  if ('letterSpacing' in ctx) ctx.letterSpacing = '24px'
  // engraved: a dark cut with a pale lower lip where the light catches it
  ctx.fillStyle = 'rgba(255, 252, 245, 0.7)'
  ctx.fillText(text, w / 2, h / 2 + 3)
  ctx.fillStyle = 'rgba(70, 60, 48, 0.88)'
  ctx.fillText(text, w / 2, h / 2)
}

/**
 * @param wings the wings: the first gets the main door, the Arena the one on the right, the Toolbox the one on the left.
 * @param works every work, in every wing (the title counts them all)
 * @param posterOf a work's poster texture
 */
export function createFoyer({ door, works, wings, posterOf, renderer, manager, lowPower, reducedMotion, playVideo, doorW, doorH, onBuilt = () => {} }) {
  const foyer = new THREE.Group()
  door.add(foyer)
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...extra })
  const add = (mesh, x, y, z, parent = foyer) => {
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const env = roomEnvironment(renderer)
  const textures = new THREE.TextureLoader(manager)
  const tiled = (url, rx, ry, color = true) => {
    const t = textures.load(url)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(rx, ry)
    t.anisotropy = 8
    if (color) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const brass = lit({ color: 0xcf9c58, metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 1.5 })
  const velvet = matte({ color: 0x8e1a2c })
  const marbleStone = matte({ color: 0xf2eee6 }, 0.75)
  const plaster = matte({
    map: tiled('/models/wall.webp', 0.32, 0.32), normalMap: tiled('/models/wall-normal.webp', 0.32, 0.32, false),
    color: 0x466b98, shadowSide: THREE.DoubleSide,
  })
  const wood = matte({ color: 0x241a15 })
  const iron = matte({ color: 0x15171b })
  const additive = (map, color, opacity) =>
    basic(color, { map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })

  // ---------- room ----------
  const facadeShape = new THREE.Shape()
  facadeShape.moveTo(-HALF_W, -0.2)
  facadeShape.lineTo(HALF_W, -0.2)
  facadeShape.lineTo(HALF_W, HEIGHT)
  facadeShape.lineTo(-HALF_W, HEIGHT)
  facadeShape.lineTo(-HALF_W, -0.2)
  const hole = new THREE.Path()
  hole.moveTo(-doorW / 2, 0)
  hole.lineTo(-doorW / 2, doorH)
  hole.lineTo(doorW / 2, doorH)
  hole.lineTo(doorW / 2, 0)
  hole.lineTo(-doorW / 2, 0)
  facadeShape.holes.push(hole)
  // the side doors
  const wingOf = (id) => wings.find((w) => w.id === id)
  const sides = [
    { x: SIDE_X, wing: wingOf('arena'), w: SIDE_W, h: SIDE_H },
    { x: -SIDE_X, wing: wingOf('toolbox'), ...TOOLBOX_HOLE },
  ].filter((d) => d.wing)
  for (const { x, w, h: top } of sides) {
    const h = new THREE.Path()
    h.moveTo(x - w / 2, 0)
    h.lineTo(x - w / 2, top)
    h.lineTo(x + w / 2, top)
    h.lineTo(x + w / 2, 0)
    h.lineTo(x - w / 2, 0)
    facadeShape.holes.push(h)
  }
  for (const o of WINDOWS) facadeShape.holes.push(new THREE.Path(archPoints(o.x, o.w, o.sill, o.spring)))
  const facade = add(new THREE.Mesh(new THREE.ShapeGeometry(facadeShape, 4), plaster), 0, 0, WALL_Z)
  add(new THREE.Mesh(facade.geometry, basic(0x0b1018, { side: THREE.BackSide })), 0, 0, WALL_Z) // its back, seen from the hall
  facade.castShadow = true // moonlight only gets in where the wall is open
  const sky = skyMaterial()
  for (const o of WINDOWS) archWindow({ add, wallZ: WALL_Z, sky, marble: marbleStone, iron, ...o })

  const floorZ = WALL_Z + DEPTH / 2
  let reflector = null
  if (!lowPower) {
    reflector = createMirror(new THREE.PlaneGeometry(HALF_W * 2, DEPTH), {
      textureWidth: 768,
      textureHeight: 480,
      color: 0x9a9a9a,
    })
    reflector.rotation.x = -Math.PI / 2
    add(reflector, 0, -0.003, floorZ)
  }
  const FLOOR_SOLID = 0.5 // how much of the stone shows over its reflection
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, DEPTH),
    matte({
      map: tiled('/models/floor.webp', 5.28, 3.08), normalMap: tiled('/models/floor-normal.webp', 5.28, 3.08, false),
      color: 0x8494b0, transparent: !!reflector, opacity: reflector ? FLOOR_SOLID : 1,
    }),
  )
  floor.receiveShadow = true
  floor.rotation.x = -Math.PI / 2
  add(floor, 0, 0, floorZ)
  // a glass roof between the beams
  const roof = skyMaterial(true)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, DEPTH), roof)
  ceiling.rotation.x = Math.PI / 2
  add(ceiling, 0, HEIGHT, floorZ)
  // seen only by the shadows: the roof keeps the moon to the windows
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2 + 8, DEPTH + 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }))
  lid.castShadow = true
  lid.rotation.x = Math.PI / 2
  add(lid, 0, HEIGHT + 0.05, floorZ + 2)
  // and the hall and the Arena's room keep it out of the doorways
  for (const [x, w, h] of [[0, doorW + 3, doorH + 1.4], ...sides.map((d) => [d.x, d.w + 0.6, d.h + 0.6])]) {
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lid.material)
    shade.castShadow = true
    add(shade, x, h / 2, WALL_Z - NICHE - 0.1)
  }
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, HEIGHT + 0.4), plaster)
    w.rotation.y = -s * Math.PI / 2
    w.receiveShadow = true
    add(w, s * HALF_W, HEIGHT / 2, floorZ)
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, HEIGHT + 0.4), basic(0x0a0c12))
  back.rotation.y = Math.PI
  add(back, 0, HEIGHT / 2, WALL_Z + DEPTH)

  // ---------- the lights ----------
  const lamp = (light, x, y, z) => add(light, x, y, z)
  const moonlight = lamp(new THREE.DirectionalLight(0x86aef5, 6), -MOONFALL.x * 14, 4 - MOONFALL.y * 14, WALL_Z + 2 - MOONFALL.z * 14)
  add(moonlight.target, 0, 4, WALL_Z + 2)
  moonlight.castShadow = true
  moonlight.shadow.mapSize.setScalar(lowPower ? 1024 : 2048)
  Object.assign(moonlight.shadow.camera, { left: -16, right: 13, top: 16, bottom: -10, near: 1, far: 34 })
  moonlight.shadow.bias = -0.0006
  moonlight.shadow.normalBias = 0.02
  moonlight.shadow.radius = 3
  // a museum spot on the queen, high on the visitor's right
  const spot = lamp(new THREE.SpotLight(0xffdcae, 120, 16, 0.3, 0.7, 1.9), PIECE_X + 3.9, 6.7, WALL_Z + 6.6)
  add(spot.target, PIECE_X, 2.5, PIECE_Z)
  spot.castShadow = true
  spot.shadow.mapSize.setScalar(lowPower ? 1024 : 2048)
  Object.assign(spot.shadow.camera, { near: 2, far: 14 })
  spot.shadow.bias = -0.0004
  spot.shadow.normalBias = 0.015
  spot.shadow.radius = 4
  for (const x of [-SIDE_X, SIDE_X]) lamp(new THREE.PointLight(0xffc48c, 21, 12, 1.8), x, 5.5, WALL_Z + 2.4)
  add(new THREE.HemisphereLight(0x7f90b4, 0x4a3626, 0.8), 0, HEIGHT, floorZ)

  // ---------- door surround: stone architrave, brass edge, glowing reveal ----------
  const stone = matte({ color: 0x2a2e37 }, 0.5)
  const post = new THREE.BoxGeometry(0.34, doorH + 0.34, 0.14)
  for (const s of [-1, 1]) add(new THREE.Mesh(post, stone), s * (doorW / 2 + 0.17), (doorH + 0.34) / 2, WALL_Z + 0.07)
  add(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.68, 0.34, 0.14), stone), 0, doorH + 0.17, WALL_Z + 0.07)
  add(new THREE.Mesh(new THREE.BoxGeometry(doorW + 1.1, 0.1, 0.26), stone), 0, doorH + 0.39, WALL_Z + 0.13)
  const thin = (w, h, x, y, z, mat) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), mat), x, y, z)
  const reveal = basic(0xf3e7d1)
  thin(0.03, doorH, -doorW / 2, doorH / 2, WALL_Z + 0.15, reveal)
  thin(0.03, doorH, doorW / 2, doorH / 2, WALL_Z + 0.15, reveal)
  thin(doorW + 0.03, 0.03, 0, doorH, WALL_Z + 0.15, reveal)
  const edgeW = doorW + 0.68
  thin(0.025, doorH + 0.34, -edgeW / 2, (doorH + 0.34) / 2, WALL_Z + 0.15, brass)
  thin(0.025, doorH + 0.34, edgeW / 2, (doorH + 0.34) / 2, WALL_Z + 0.15, brass)
  thin(edgeW, 0.025, 0, doorH + 0.34, WALL_Z + 0.15, brass)

  // a brass line at hand height, broken by every door surround
  const line = brass
  const doorEdge = doorW / 2 + 0.62
  for (const s of [-1, 1]) {
    const side = sides.find((d) => Math.sign(d.x) === s)
    const breaks = side ? [[doorEdge, SIDE_X - SIDE_W / 2 - 0.4], [SIDE_X + SIDE_W / 2 + 0.4, HALF_W]] : [[doorEdge, HALF_W]]
    for (const [a, b] of breaks) thin(b - a, 0.025, s * (a + b) / 2, 0.62, WALL_Z + 0.012, line)
  }

  // ---------- a classical doorway: fluted columns carrying an entablature, an urn at each end ----------
  const wash = glowTexture()
  const COL_X = doorW / 2 + 0.8
  const COL_H = 4.45
  const ENT_Z = WALL_Z + 0.3
  const mainWashes = []
  for (const s of [-1, 1]) {
    add(column({ height: COL_H, marble: marbleStone }), s * COL_X, 0, ENT_Z)
    // the light falling on the stone behind each column
    mainWashes.push(add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), additive(wash, 0xffcf8a, 0.12)), s * COL_X, 2.4, WALL_Z + 0.016).material)
  }
  const entW = COL_X * 2 + 0.7
  add(new THREE.Mesh(new THREE.BoxGeometry(entW, 0.34, 0.56), marbleStone), 0, COL_H + 0.17, ENT_Z)
  thin(entW, 0.02, 0, COL_H + 0.08, ENT_Z + 0.29, brass)
  add(new THREE.Mesh(new THREE.BoxGeometry(entW + 0.3, 0.08, 0.68), marbleStone), 0, COL_H + 0.38, ENT_Z)
  for (const s of [-1, 1]) add(urn(marbleStone), s * COL_X, COL_H + 0.42, ENT_Z).scale.setScalar(0.8)

  // ---------- cornice along the top of the wall, coffered ceiling ----------
  add(new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.3, 0.34), marbleStone), 0, HEIGHT - 0.15, WALL_Z + 0.17)
  // dentils under the cornice
  const dentils = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.13, 0.12), matte({ color: 0xf2eee6 }, 0.75), HALF_W * 10)
  const step = new THREE.Matrix4()
  for (let i = 0; i < HALF_W * 10; i++) dentils.setMatrixAt(i, step.makeTranslation(-HALF_W + 0.1 + i * 0.2, HEIGHT - 0.37, WALL_Z + 0.07))
  add(dentils, 0, 0, 0)
  // pilasters between the bays, and a marble skirting
  for (const x of [-10.95, -6.9, -3.35, 3.35, 6.9, 10.95]) {
    for (const [w, h, d, y] of [[0.42, 6.4, 0.09, 3.7], [0.56, 0.5, 0.15, 0.25], [0.54, 0.16, 0.15, 6.86], [0.62, 0.08, 0.2, 6.98]]) add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), marbleStone), x, y, WALL_Z + d / 2)
  }
  add(coffers({ width: HALF_W * 2, depth: DEPTH, y: HEIGHT, brass, wood }), 0, 0, floorZ)

  // ---------- an oxblood runner from the door to where the visitor stands ----------
  add(runner(2, DEPTH - 0.4), 0, 0.006, WALL_Z + 0.2 + (DEPTH - 0.4) / 2)

  // ---------- the title, lettered above the door ----------
  const year = Math.max(...works.map((p) => p.year || 0)) || new Date().getFullYear()
  const sub = `${works.length} things I built in ${year}`
  // brass letters standing off the plaster
  const letters = new TextGeometry('Steven Widinata', {
    font: new Font(titleFont), size: 0.58, depth: 0.05, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.009, bevelSegments: 3,
  })
  letters.computeBoundingBox()
  letters.translate(-(letters.boundingBox.max.x + letters.boundingBox.min.x) / 2, 0, 0)
  const title = add(new THREE.Mesh(letters, brass), 0, 6.08, WALL_Z + 0.05)
  title.castShadow = true
  const subTex = canvasTexture(1024, 128, (ctx, w, h) => drawSub(ctx, w, h, sub))
  subTex.anisotropy = 4
  document.fonts.load('400 40px Newsreader').then(() => {
    drawSub(subTex.image.getContext('2d'), 1024, 128, sub)
    subTex.needsUpdate = true
  }, () => {})
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.34), basic(0xffffff, { map: subTex, transparent: true, depthWrite: false })), 0, 5.66, WALL_Z + 0.02)

  // ---------- the main door's wing, cut into the frieze ----------
  const friezeCanvas = document.createElement('canvas')
  friezeCanvas.width = 2048
  friezeCanvas.height = 160
  const friezeTex = new THREE.CanvasTexture(friezeCanvas)
  friezeTex.colorSpace = THREE.SRGBColorSpace
  friezeTex.anisotropy = 4
  const paintFrieze = () => {
    drawFrieze(friezeCanvas.getContext('2d'), friezeCanvas.width, friezeCanvas.height, wings[0].name.toUpperCase())
    friezeTex.needsUpdate = true
  }
  paintFrieze()
  add(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4 * (160 / 2048)), basic(0xffffff, { map: friezeTex, transparent: true, depthWrite: false })), 0, COL_H + 0.19, ENT_Z + 0.283)

  // ---------- hover and picking: each door's lights come up when it's pointed at ----------
  const hitTargets = []
  const doors = [] // hover state per door: { wing, hover, lights: [[material, rest, lit]] }
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  const hitArea = (wing, w, h, x, y) => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), hitMat), x, y, WALL_Z + 0.25)
    m.userData = { wing: wing.id }
    hitTargets.push(m)
  }
  doors.push({ wing: wings[0].id, hover: 0, lights: mainWashes.map((m) => [m, m.opacity, m.opacity + 0.25]) })
  hitArea(wings[0], doorW + 0.7, doorH + 0.4, 0, (doorH + 0.4) / 2)

  // ---------- the Arena's door on the right, the Toolbox's on the left, the centerpiece beyond it ----------
  for (const side of sides) {
    const station = (side.wing.id === 'arena' ? arenaStation : toolboxStation)({
      add, thin, basic, additive, wash,
      marble: marbleStone,
      x: side.x,
      wing: side.wing,
      works: works.filter((p) => p.wing === side.wing.id),
      wallZ: WALL_Z,
      w: SIDE_W,
      h: SIDE_H,
      depth: NICHE,
    })
    side.station = station
    doors.push({ wing: side.wing.id, hover: 0, lights: station.lights, onHover: station.setHover })
    hitArea(side.wing, station.hit.w, station.hit.h, side.x, station.hit.h / 2)
    add(chandelier({ brass, ceilingY: HEIGHT - 0.22, drop: 0.9, scale: 1.05 }), side.x, 0, WALL_Z + 1.9)
  }
  const piece = centerpiece({
    add, basic, additive, wash, brass, env, manager, onBuilt,
    marble: marbleStone,
    x: PIECE_X,
    z: PIECE_Z,
    wallZ: WALL_Z,
    works,
    posterOf,
    playVideo,
    reducedMotion,
  })
  hitTargets.push(...piece.hitTargets)
  doors.push({ piece: true, hover: 0, lights: piece.lights })
  Promise.all([document.fonts.load('500 80px Archivo')]).then(() => paintFrieze(), () => {})

  // ---------- rope line leading to the door ----------
  const postGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.9, 16)
  const footGeo = new THREE.CylinderGeometry(0.15, 0.17, 0.035, 32)
  const knobGeo = new THREE.SphereGeometry(0.052, 20, 14)
  const ropeZ = [WALL_Z + 1.2, WALL_Z + 2.9, WALL_Z + 4.6]
  for (const s of [-1, 1]) {
    const x = s * 1.25
    ropeZ.forEach((z, k) => {
      add(new THREE.Mesh(postGeo, brass), x, 0.47, z)
      add(new THREE.Mesh(footGeo, brass), x, 0.018, z)
      add(new THREE.Mesh(knobGeo, brass), x, 0.95, z)
      if (k === 0) return
      const a = new THREE.Vector3(x, 0.88, ropeZ[k - 1])
      const b = new THREE.Vector3(x, 0.88, z)
      const mid = new THREE.Vector3(x, 0.52, (a.z + b.z) / 2)
      foyer.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 32, 0.028, 10), velvet))
    })
  }

  // light spilling out of the doorway across the floor
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), additive(spillTexture(), 0xffe2b8, 0.2))
  spill.rotation.x = -Math.PI / 2
  add(spill, 0, 0.012, WALL_Z + 3.2)

  // moonlight hanging in the air (soft layers: too much overdraw for weak GPUs)
  const shaftMesh = lowPower ? null : moonShaft({ add, wallZ: WALL_Z, dir: MOONFALL, ...WINDOWS[0] })
  const shaft = shaftMesh?.material

  // everything that throws a shadow stands still, so its shadow is drawn once
  // small things and the light in the air don't show in the floor
  dentils.layers.set(UNREFLECTED)
  shaftMesh?.layers.set(UNREFLECTED)
  mergeStill(foyer, [piece.root])
  mergeStill(piece.root, [piece.carousel, piece.tv])

  // the order solid things are drawn in. The walls and the sky are the dearest to shade, so whatever
  // stands in front of them goes first and they only fill what's left.
  const solids = []
  foyer.traverse((o) => {
    if (o.isMesh && !o.isReflector && !o.material.transparent && !o.renderOrder) solids.push([o, o.material === plaster || o.material === sky || o.material === roof ? 1 : 0])
  })
  // hiding a light would make three rebuild every shader, so none may sit inside what gets hidden
  const lights = []
  foyer.traverse((o) => o.isLight && lights.push(o))
  for (const l of lights) if (l.parent !== foyer) foyer.attach(l)
  const scenery = foyer.children.filter((o) => !o.isLight)

  let hovered = null
  let time = 0
  let shown = true
  return {
    /** Draw the foyer before the hall (standing in it), or after (looking back at it through the door). */
    setNear(near) {
      for (const [o, late] of solids) o.renderOrder = (near ? -2 : 1) + late
    },
    /** Skip the foyer while no part of it can be seen. */
    setShown(v) {
      if (v === shown) return
      shown = v
      for (const o of scenery) o.visible = v
      if (reflector) reflector.visible = false // update() brings it back
    },
    /** Settles once the scans have arrived, or failed to. */
    built: piece.built,
    get mirror() {
      return reflector
    },
    /** What can be picked: the doors (userData.wing) and the centerpiece's works (userData.wing and .slug). */
    hitTargets,
    /** Where each side door stands, in the door's local space: its centre, its threshold, the alcove's back wall,
     *  and the screen to sit down at (with the colour the walk fades to), or the view to walk up to. */
    sideDoors: Object.fromEntries(
      sides.map((d) => [d.wing.id, { x: d.x, threshold: WALL_Z + 0.1, back: WALL_Z - NICHE, screen: d.station?.screen, view: d.station?.view, veil: d.station?.veil }]),
    ),
    get hasReflection() {
      return !!reflector
    },
    /** Swap the mirrored floor for plain marble, for GPUs that can't keep up. */
    dropReflection() {
      if (!reflector) return
      reflector.removeFromParent()
      reflector.dispose()
      reflector = null
      floor.material.transparent = false
      floor.material.opacity = 1
      floor.material.needsUpdate = true
    },
    /** Point at a door or a work (a hit's userData, or null): its light comes up. */
    setHover(hit) {
      hovered = hit
      piece.setHover(hit)
    },
    /** A label for the pointer, for what the hit stands for (null for the doors, which are signed). */
    labelOf(hit) {
      return hit?.slug ? piece.labelOf(hit) : null
    },
    /** Ease hover states while the visitor is in (or can see) the foyer. */
    update(dt, active) {
      if (reflector) reflector.visible = active
      floor.material.opacity = active && reflector ? FLOOR_SOLID : 1
      piece.update(dt, active)
      if (!active) return
      if (!reducedMotion) time += dt
      sky.uniforms.time.value = roof.uniforms.time.value = time
      if (shaft) shaft.uniforms.time.value = time
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 10)
      for (const d of doors) {
        const on = d.piece ? !!hovered?.slug : !hovered?.slug && d.wing === hovered?.wing
        d.hover += ((on ? 1 : 0) - d.hover) * k
        for (const [m, rest, lit] of d.lights) m.opacity = rest + (lit - rest) * d.hover
        d.onHover?.(d.hover)
      }
    },
  }
}
