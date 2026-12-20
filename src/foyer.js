// The entrance foyer outside the hall: a dark stone room with a doorway per wing. The main door
// (the first wing) opens straight into the hall under the show's title; a side door opens onto a
// lit niche painted in its wing's colour, showing that wing's first work.
// A rope line, chandeliers and a marble floor.
// Everything is drawn in the door's local space: x along the wall, y up, z out toward the visitor.
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { canvasTexture, spillTexture, marbleTexture, shadowTexture, shade, matcap } from './materials.js'
import { chandelier, column, urn, runner, coffers } from './foyerDecor.js'
import { POSTER_ASPECT } from './posters.js'

const HALF_W = 10
const DEPTH = 14
const HEIGHT = 7.5
const WALL_Z = 0.75 // the facade, just outside the hall's outer wall

// the side doors: one either side of the main door, each opening onto a shallow lit niche
const SIDE_X = 5.7 // centre of each side door, from the main door
const SIDE_W = 1.8
const SIDE_H = 3.1
const NICHE = 0.72 // how deep the niche behind a side door goes
const MAT = 0.08 // white mat around the work in a niche, as a share of the image width
const GOLD = 0.028 // gilt edge, same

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

/** The show's title, lettered on the stone above the door like gallery vinyl. */
function drawTitle(ctx, w, h, sub) {
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#efe6d6'
  let size = 300
  do {
    ctx.font = `500 ${size}px Archivo, sans-serif`
    size -= 4
  } while (ctx.measureText('Steven Widinata').width > w * 0.96 && size > 60)
  ctx.fillText('Steven Widinata', w / 2, h * 0.6)
  ctx.fillStyle = 'rgba(239, 230, 214, 0.62)'
  ctx.font = `400 ${Math.round(size * 0.3)}px Newsreader, Georgia, serif`
  ctx.fillText(sub, w / 2, h * 0.92)
}

/** A side door's wing, lettered above it like the title: its name, then what it holds. */
function drawWingSign(ctx, w, h, name, sub) {
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#efe6d6'
  ctx.font = '500 200px Archivo, sans-serif'
  ctx.fillText(name, w / 2, h * 0.56)
  ctx.fillStyle = 'rgba(239, 230, 214, 0.62)'
  ctx.font = 'italic 400 84px Newsreader, Georgia, serif'
  ctx.fillText(sub, w / 2, h * 0.9)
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

const worksLabel = (n) => `${n} ${n === 1 ? 'work' : 'works'}`

/**
 * @param wings the wings in order: the first gets the main door, the second the door on the right
 *   (the way the hall turns as you walk in) and a third, if any, the door on the left.
 * @param works every work, in every wing (the title counts them all)
 * @param posterOf a work's poster texture
 */
export function createFoyer({ door, works, wings, posterOf, lowPower, reducedMotion, doorW, doorH }) {
  const foyer = new THREE.Group()
  door.add(foyer)
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...extra })
  const add = (mesh, x, y, z, parent = foyer) => {
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const brass = new THREE.MeshMatcapMaterial({
    matcap: matcap([[0, '#fff0c2'], [0.35, '#d8b26a'], [0.7, '#8c6728'], [1, '#2a1d0b']]), fog: false,
  })
  const velvet = new THREE.MeshMatcapMaterial({
    matcap: matcap([[0, '#d04a5a'], [0.5, '#86182a'], [1, '#2a060c']], 0.25), fog: false,
  })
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
  // the side doors (only as many as there are wings after the first)
  const sides = [
    { x: SIDE_X, wing: wings[1] },
    { x: -SIDE_X, wing: wings[2] },
  ].filter((d) => d.wing)
  for (const { x } of sides) {
    const h = new THREE.Path()
    h.moveTo(x - SIDE_W / 2, 0)
    h.lineTo(x - SIDE_W / 2, SIDE_H)
    h.lineTo(x + SIDE_W / 2, SIDE_H)
    h.lineTo(x + SIDE_W / 2, 0)
    h.lineTo(x - SIDE_W / 2, 0)
    facadeShape.holes.push(h)
  }
  const facadeGeo = shade(new THREE.ShapeGeometry(facadeShape, 4), (x, y) => {
    // warmer near the door, falling off toward the corners
    const d = Math.hypot(x / 2.2, (y - doorH * 0.5) / 2.6)
    return 0.5 + 0.5 * Math.exp(-d * d * 0.25) - Math.max(0, y - 6.2) * 0.08
  })
  add(new THREE.Mesh(facadeGeo, basic(0x221e1c, { vertexColors: true })), 0, 0, WALL_Z)

  const floorZ = WALL_Z + DEPTH / 2
  let reflector = null
  if (!lowPower) {
    reflector = new Reflector(new THREE.PlaneGeometry(HALF_W * 2, DEPTH), {
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0x777777,
    })
    reflector.rotation.x = -Math.PI / 2
    add(reflector, 0, -0.003, floorZ)
  }
  const marble = marbleTexture()
  marble.repeat.set(3, 2.2)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, DEPTH),
    basic(0x24201d, { map: marble, transparent: !!reflector, opacity: reflector ? 0.82 : 1 }),
  )
  floor.rotation.x = -Math.PI / 2
  add(floor, 0, 0, floorZ)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, DEPTH), basic(0x0c0b0b))
  ceiling.rotation.x = Math.PI / 2
  add(ceiling, 0, HEIGHT, floorZ)
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, HEIGHT + 0.4), basic(0x121010))
    w.rotation.y = -s * Math.PI / 2
    add(w, s * HALF_W, HEIGHT / 2, floorZ)
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, HEIGHT + 0.4), basic(0x0e0d0d))
  back.rotation.y = Math.PI
  add(back, 0, HEIGHT / 2, WALL_Z + DEPTH)

  // ---------- door surround: stone architrave, brass edge, glowing reveal ----------
  const stone = basic(0x3a3530)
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
  const line = basic(0x7d6236)
  const doorEdge = doorW / 2 + 0.62
  for (const s of [-1, 1]) {
    const side = sides.find((d) => Math.sign(d.x) === s)
    const breaks = side ? [[doorEdge, SIDE_X - SIDE_W / 2 - 0.4], [SIDE_X + SIDE_W / 2 + 0.4, HALF_W]] : [[doorEdge, HALF_W]]
    for (const [a, b] of breaks) thin(b - a, 0.025, s * (a + b) / 2, 0.62, WALL_Z + 0.012, line)
  }

  // ---------- a classical doorway: fluted columns carrying an entablature, an urn at each end ----------
  const wash = glowTexture()
  const marbleStone = new THREE.MeshMatcapMaterial({
    matcap: matcap([[0, '#fffdf8'], [0.35, '#ece5da'], [0.7, '#b3aa9d'], [1, '#4a443c']], 0.55), fog: false,
  })
  const COL_X = doorW / 2 + 0.8
  const COL_H = 4.45
  const ENT_Z = WALL_Z + 0.3
  const mainWashes = []
  for (const s of [-1, 1]) {
    add(column({ height: COL_H }), s * COL_X, 0, ENT_Z)
    // the light falling on the stone behind each column
    mainWashes.push(add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), additive(wash, 0xffcf8a, 0.35)), s * COL_X, 2.4, WALL_Z + 0.016).material)
  }
  const entW = COL_X * 2 + 0.7
  add(new THREE.Mesh(new THREE.BoxGeometry(entW, 0.34, 0.56), marbleStone), 0, COL_H + 0.17, ENT_Z)
  thin(entW, 0.02, 0, COL_H + 0.08, ENT_Z + 0.29, brass)
  add(new THREE.Mesh(new THREE.BoxGeometry(entW + 0.3, 0.08, 0.68), marbleStone), 0, COL_H + 0.38, ENT_Z)
  for (const s of [-1, 1]) add(urn(), s * COL_X, COL_H + 0.42, ENT_Z).scale.setScalar(0.8)

  // ---------- cornice along the top of the wall, coffered ceiling ----------
  add(new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.3, 0.34), basic(0x2e2925)), 0, HEIGHT - 0.15, WALL_Z + 0.17)
  thin(HALF_W * 2, 0.025, 0, HEIGHT - 0.34, WALL_Z + 0.02, line)
  add(coffers({ width: HALF_W * 2, depth: DEPTH, y: HEIGHT, brass }), 0, 0, floorZ)

  // ---------- an oxblood runner from the door to where the visitor stands ----------
  add(runner(2, DEPTH - 0.4), 0, 0.006, WALL_Z + 0.2 + (DEPTH - 0.4) / 2)

  // ---------- the title, lettered above the door ----------
  const year = Math.max(...works.map((p) => p.year || 0)) || new Date().getFullYear()
  const sub = `${works.length} things I built in ${year}`
  const TITLE_W = 5.6
  const titleCanvas = document.createElement('canvas')
  titleCanvas.width = 2048
  titleCanvas.height = 512
  const titleTex = new THREE.CanvasTexture(titleCanvas)
  titleTex.colorSpace = THREE.SRGBColorSpace
  titleTex.anisotropy = 4
  const paintTitle = () => {
    drawTitle(titleCanvas.getContext('2d'), titleCanvas.width, titleCanvas.height, sub)
    titleTex.needsUpdate = true
  }
  paintTitle()
  Promise.all([document.fonts.load('500 80px Archivo'), document.fonts.load('400 40px Newsreader')]).then(paintTitle, () => {})
  const titleMat = basic(0xffffff, { map: titleTex, transparent: true, depthWrite: false })
  add(new THREE.Mesh(new THREE.PlaneGeometry(TITLE_W, TITLE_W / 4), titleMat), 0, 6.12, WALL_Z + 0.01)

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

  // ---------- the side doors: architrave, a lit niche in the wing's colour, its first work, its name above ----------
  const hitTargets = []
  const doors = [] // hover state per door: { wing, hover, lights: [[material, rest, lit]] }
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  const hitArea = (wing, w, h, x, y) => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), hitMat), x, y, WALL_Z + 0.25)
    m.userData.wing = wing.id
    hitTargets.push(m)
  }
  doors.push({ wing: wings[0].id, hover: 0, lights: mainWashes.map((m) => [m, m.opacity, m.opacity + 0.25]) })
  hitArea(wings[0], doorW + 0.7, doorH + 0.4, 0, (doorH + 0.4) / 2)

  const shadowMat = basic(0x000000, { map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 })
  const signs = []
  for (const { x, wing } of sides) {
    const count = works.filter((p) => p.wing === wing.id).length
    const tint = new THREE.Color(wing.tint)
    const paint = (base, k, mul = 1) => new THREE.Color(base).lerp(tint, k).multiplyScalar(mul)

    // the niche: a back wall lit from above in the wing's colour, darker sides, a stone floor
    const backZ = WALL_Z - NICHE
    const fromTop = (lo, hi) => (px, py) => lo + (hi - lo) * Math.min(1, Math.max(0, py / SIDE_H + 0.5))
    add(new THREE.Mesh(shade(new THREE.PlaneGeometry(SIDE_W, SIDE_H, 1, 8), fromTop(0.55, 1.05)), basic(paint(0x2c2622, 0.55), { vertexColors: true })), x, SIDE_H / 2, backZ)
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(shade(new THREE.PlaneGeometry(NICHE, SIDE_H, 1, 8), fromTop(0.45, 0.85)), basic(paint(0x231e1b, 0.4, 0.8), { vertexColors: true }))
      side.rotation.y = -s * Math.PI / 2
      add(side, x + (s * SIDE_W) / 2, SIDE_H / 2, backZ + NICHE / 2)
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(SIDE_W, NICHE), basic(0x120f0e))
    top.rotation.x = Math.PI / 2
    add(top, x, SIDE_H, backZ + NICHE / 2)
    const sill = new THREE.Mesh(new THREE.PlaneGeometry(SIDE_W, NICHE), basic(0x1b1715, { map: marble }))
    sill.rotation.x = -Math.PI / 2
    add(sill, x, 0.004, backZ + NICHE / 2)
    const nicheWash = add(new THREE.Mesh(new THREE.PlaneGeometry(SIDE_W * 1.1, SIDE_H * 1.1), additive(wash, 0xffdcaa, 0.22)), x, SIDE_H * 0.62, backZ + 0.004)

    // the wing's first work, hung in the niche: a glimpse of what's through the door
    const first = works.find((p) => p.wing === wing.id)
    if (first) {
      const w = 1.0
      const imgW = w / (1 + 2 * (MAT + GOLD))
      const imgH = imgW / POSTER_ASPECT
      const matW = imgW * (1 + 2 * MAT)
      const matH = imgH + imgW * 2 * MAT
      const h = imgH + imgW * 2 * (MAT + GOLD)
      const y = 1.72
      add(new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, h * 1.5), shadowMat), x + 0.05, y - 0.07, backZ + 0.006)
      const art = add(new THREE.Group(), x, y, backZ + 0.03)
      add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), brass), 0, 0, 0, art)
      const lit = (px, py) => 0.82 + 0.18 * Math.min(1, Math.max(0, py / matH + 0.5))
      add(new THREE.Mesh(shade(new THREE.PlaneGeometry(matW, matH, 1, 6), lit), basic(0xf1ebe0, { vertexColors: true })), 0, 0, 0.021, art)
      add(new THREE.Mesh(new THREE.PlaneGeometry(imgW, imgH), basic(0xffffff, { map: posterOf(first), toneMapped: false })), 0, 0, 0.022, art)
    }

    // architrave: stone posts and lintel, a cap, a brass edge and a pale reveal
    const POST = 0.26
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(POST, SIDE_H + POST, 0.12), stone), x + s * (SIDE_W / 2 + POST / 2), (SIDE_H + POST) / 2, WALL_Z + 0.06)
    add(new THREE.Mesh(new THREE.BoxGeometry(SIDE_W + POST * 2, POST, 0.12), stone), x, SIDE_H + POST / 2, WALL_Z + 0.06)
    add(new THREE.Mesh(new THREE.BoxGeometry(SIDE_W + POST * 2 + 0.34, 0.08, 0.22), stone), x, SIDE_H + POST + 0.04, WALL_Z + 0.11)
    const revealMat = basic(0xbfb3a0)
    thin(0.03, SIDE_H, x - SIDE_W / 2, SIDE_H / 2, WALL_Z + 0.13, revealMat)
    thin(0.03, SIDE_H, x + SIDE_W / 2, SIDE_H / 2, WALL_Z + 0.13, revealMat)
    thin(SIDE_W + 0.03, 0.03, x, SIDE_H, WALL_Z + 0.13, revealMat)
    const edgeW = SIDE_W + POST * 2
    thin(0.025, SIDE_H + POST, x - edgeW / 2, (SIDE_H + POST) / 2, WALL_Z + 0.13, brass)
    thin(0.025, SIDE_H + POST, x + edgeW / 2, (SIDE_H + POST) / 2, WALL_Z + 0.13, brass)
    thin(edgeW, 0.025, x, SIDE_H + POST, WALL_Z + 0.13, brass)

    // its name, lettered above
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 512
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const paintSign = () => {
      drawWingSign(c.getContext('2d'), c.width, c.height, wing.name, `${wing.about} · ${worksLabel(count)}`)
      tex.needsUpdate = true
    }
    paintSign()
    signs.push(paintSign)
    const SIGN_W = 3.6
    add(new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_W / 4), basic(0xffffff, { map: tex, transparent: true, depthWrite: false })), x, SIDE_H + 0.95, WALL_Z + 0.01)

    // the light on the stone around it, a chandelier in front, a pool on the floor
    const wallWash = add(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.8), additive(wash, 0xffd9a0, 0.2)), x, 3.0, WALL_Z + 0.002)
    add(chandelier({ brass, ceilingY: HEIGHT - 0.22, drop: 0.9, scale: 1.05 }), x, 0, WALL_Z + 1.7)
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), additive(spillTexture(), 0xffe2b8, 0.16))
    pool.rotation.x = -Math.PI / 2
    add(pool, x, 0.012, WALL_Z + 1.4)

    doors.push({
      wing: wing.id,
      hover: 0,
      revealMat,
      lights: [[nicheWash.material, 0.22, 0.5], [wallWash.material, 0.2, 0.34], [pool.material, 0.16, 0.3]],
    })
    hitArea(wing, SIDE_W + POST * 2 + 0.3, SIDE_H + 1.9, x, (SIDE_H + 1.9) / 2)
  }
  Promise.all([document.fonts.load('500 80px Archivo'), document.fonts.load('italic 400 40px Newsreader')]).then(
    () => {
      paintFrieze()
      signs.forEach((paint) => paint())
    },
    () => {},
  )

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
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), additive(spillTexture(), 0xffe9c8, 0.4))
  spill.rotation.x = -Math.PI / 2
  add(spill, 0, 0.012, WALL_Z + 3.2)

  let hovered = null
  return {
    /** The doors, for picking: each carries userData.wing. */
    hitTargets,
    /** Where each side door stands, in the door's local space: its centre, its threshold and the niche's back wall. */
    sideDoors: Object.fromEntries(sides.map((d) => [d.wing.id, { x: d.x, threshold: WALL_Z + 0.1, back: WALL_Z - NICHE }])),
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
    /** Point at a wing's door (null for none): its light comes up. */
    setHover(wing) {
      hovered = wing
    },
    /** Ease hover states while the visitor is in (or can see) the foyer. */
    update(dt, active) {
      if (reflector) reflector.visible = active
      floor.material.opacity = active && reflector ? 0.82 : 1
      if (!active) return
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 10)
      for (const d of doors) {
        d.hover += ((d.wing === hovered ? 1 : 0) - d.hover) * k
        for (const [m, rest, lit] of d.lights) m.opacity = rest + (lit - rest) * d.hover
        d.revealMat?.color.setRGB(0.75 + 0.2 * d.hover, 0.7 + 0.21 * d.hover, 0.63 + 0.19 * d.hover, THREE.SRGBColorSpace)
      }
    },
  }
}
