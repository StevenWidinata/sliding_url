// The foyer's left-hand centerpiece: a smooth marble figure on a pedestal, holding a walnut
// television over its head. Around the pedestal turns a carousel of small framed works, every
// work in the show. The frame passing the front is the one on the TV, which flicks to static
// between channels like an old set. Point at a frame and the carousel stops and the TV tunes to
// it; click a frame (or the TV) to go straight to that work.
// Drawn in the door's local space (x along the wall, y up, z out toward the visitor).
import * as THREE from 'three'
import { canvasTexture, matcap } from './materials.js'
import { videoSrc } from './posters.js'

const TAU = Math.PI * 2
const HOLD = 6 // seconds each work spends at the front of the carousel
const STATIC = 0.3 // seconds of static between channels

// sizes, in metres
const STEP_R = 1.5 // the stone step the carousel stands on
const RING_R = 1.22 // where the frames turn
const FRAME_W = 0.44
const FRAME_H = FRAME_W / 1.6
const FRAME_Y = 0.7 // the frames' centres
const PED_R = 0.42 // the pedestal under the figure
const PED_H = 0.9
const TV_W = 1.24
const TV_H = 0.9
const TV_D = 0.66
const SCREEN_W = 0.86
const SCREEN_H = SCREEN_W / 1.6

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** The TV's own picture furniture: scanlines, a dark edge, the channel number and the work's name. */
function drawOverlay(ctx, w, h, work, channel) {
  ctx.clearRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'
    ctx.fillRect(0, y, w, 2)
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
  if (!work) return
  ctx.textBaseline = 'alphabetic'
  // the channel, in the corner, the way old sets showed it
  ctx.textAlign = 'right'
  ctx.font = `700 ${Math.round(h * 0.13)}px 'Pixelify Sans', monospace`
  ctx.fillStyle = 'rgba(0,0,0,0.6)'
  ctx.fillText(`CH ${String(channel).padStart(2, '0')}`, w - w * 0.05 + 3, h * 0.2 + 3)
  ctx.fillStyle = '#c8f2b8'
  ctx.fillText(`CH ${String(channel).padStart(2, '0')}`, w - w * 0.05, h * 0.2)
  // the work's name across the bottom
  const band = h * 0.3
  const g = ctx.createLinearGradient(0, h - band, 0, h)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.75)')
  ctx.fillStyle = g
  ctx.fillRect(0, h - band, w, band)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fbf7ef'
  let size = Math.round(h * 0.13)
  do {
    ctx.font = `600 ${size}px Archivo, sans-serif`
    size -= 2
  } while (ctx.measureText(work.title).width > w * 0.88 && size > 12)
  ctx.fillText(work.title, w * 0.05, h * 0.9)
}

/**
 * @param works every work in the show, in carousel order
 * @param posterOf a work's poster texture
 * @param playVideo play the works' recordings on the TV (otherwise it shows their stills)
 * @returns the hit meshes (each carrying userData.wing and userData.slug), its hover lights, and
 *          setHover / update / labelOf for the foyer
 */
export function centerpiece({ add, basic, additive, wash, brass, x, z, wallZ, works, posterOf, playVideo, reducedMotion }) {
  const SCALE = 1.12
  const root = new THREE.Group()
  add(root, x, 0, z).scale.setScalar(SCALE)
  const marble = new THREE.MeshMatcapMaterial({
    matcap: matcap([[0, '#fffdf8'], [0.35, '#ece5da'], [0.7, '#b3aa9d'], [1, '#4a443c']], 0.55), fog: false,
  })
  const walnut = new THREE.MeshMatcapMaterial({
    matcap: matcap([[0, '#c48d5c'], [0.4, '#7a4c2b'], [0.75, '#46291a'], [1, '#160c06']], 0.5), fog: false,
  })
  const stone = basic(0x2a2522)
  const dark = basic(0x141210)
  const at = (mesh, px, py, pz, parent = root) => {
    mesh.position.set(px, py, pz)
    parent.add(mesh)
    return mesh
  }

  // ---------- the step, and the pedestal ----------
  at(new THREE.Mesh(new THREE.CylinderGeometry(STEP_R, STEP_R + 0.05, 0.1, 72), stone), 0, 0.05, 0)
  at(new THREE.Mesh(new THREE.TorusGeometry(STEP_R + 0.01, 0.012, 8, 96), brass), 0, 0.1, 0).rotation.x = Math.PI / 2
  at(new THREE.Mesh(new THREE.CylinderGeometry(PED_R + 0.06, PED_R + 0.08, 0.08, 48), marble), 0, 0.14, 0)
  at(new THREE.Mesh(new THREE.CylinderGeometry(PED_R - 0.03, PED_R, PED_H - 0.16, 48), marble), 0, 0.1 + PED_H / 2, 0)
  at(new THREE.Mesh(new THREE.CylinderGeometry(PED_R + 0.07, PED_R + 0.05, 0.07, 48), marble), 0, PED_H + 0.035, 0)
  at(new THREE.Mesh(new THREE.TorusGeometry(PED_R - 0.01, 0.01, 8, 64), brass), 0, PED_H - 0.08, 0).rotation.x = Math.PI / 2

  // ---------- the figure: smooth modern marble, arms up, the TV resting on its hands ----------
  const fig = new THREE.Group()
  at(fig, 0, PED_H + 0.07, 0)
  const up = new THREE.Vector3(0, 1, 0)
  const limb = (a, b, r) => {
    const from = new THREE.Vector3(...a)
    const to = new THREE.Vector3(...b)
    const dir = to.clone().sub(from)
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, dir.length(), 8, 20), marble)
    m.position.copy(from).add(to).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(up, dir.normalize())
    fig.add(m)
    return m
  }
  // a long robe from the hem to the waist, its folds cut into a lathe, deepest at the hem
  const prof = []
  for (let k = 0; k <= 16; k++) {
    const t = k / 16 // 0 at the hem, 1 at the waist
    prof.push(new THREE.Vector2(0.15 + 0.09 * Math.pow(1 - t, 1.6), 0.03 + t * 0.95))
  }
  const robe = new THREE.LatheGeometry(prof, 72)
  const rp = robe.attributes.position
  for (let i = 0; i < rp.count; i++) {
    const px = rp.getX(i)
    const pz = rp.getZ(i)
    const t = (rp.getY(i) - 0.03) / 0.95
    const a = Math.atan2(pz, px)
    const k = 1 + (0.07 * Math.sin(a * 13) + 0.03 * Math.sin(a * 6 + 1.3)) * (1 - t * 0.85)
    rp.setX(i, px * k)
    rp.setZ(i, pz * k)
  }
  robe.computeVertexNormals()
  fig.add(new THREE.Mesh(robe, marble))
  // toes showing under the hem
  for (const s of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), marble)
    foot.scale.set(0.9, 0.5, 1.6)
    foot.position.set(s * 0.08, 0.025, 0.2)
    fig.add(foot)
  }
  // bodice and chest, then the neck and a head with its hair tied back, bowed a touch
  const bodice = limb([0, 0.98, 0], [0, 1.12, 0], 0.14)
  bodice.scale.set(1.12, 1, 0.78)
  const chest = limb([0, 1.14, 0], [0, 1.3, 0], 0.15)
  chest.scale.set(1.25, 1, 0.78)
  limb([0, 1.4, 0.0], [0, 1.5, 0.02], 0.045)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 20), marble)
  head.scale.set(0.9, 1.1, 1)
  head.position.set(0, 1.6, 0.03)
  fig.add(head)
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), marble)
  bun.position.set(0, 1.63, -0.07)
  fig.add(bun)
  // arms raised, elbows out, hands under the set
  const HAND_Y = 1.98
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.21, 1.34, 0]
    const elbow = [s * 0.4, 1.62, 0.02]
    const hand = [s * 0.34, HAND_Y - 0.03, 0.02]
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 14), marble)
    ball.position.set(...shoulder)
    fig.add(ball)
    limb(shoulder, elbow, 0.048)
    limb(elbow, hand, 0.04)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), marble)
    palm.scale.set(1.1, 0.6, 1.3)
    palm.position.set(hand[0], hand[1] + 0.02, hand[2])
    fig.add(palm)
  }

  // ---------- the television ----------
  const tv = new THREE.Group()
  const tvY = PED_H + 0.07 + HAND_Y + TV_H / 2 - 0.01
  at(tv, 0, tvY, 0.02)
  tv.rotation.x = -0.06 // tipped a little toward the visitor
  const body = new THREE.Mesh(new THREE.BoxGeometry(TV_W, TV_H, TV_D), walnut)
  tv.add(body)
  // the front: a dark panel, the screen on the left, knobs and a grille on the right
  const front = TV_D / 2
  const panelW = TV_W - 0.1
  const panelH = TV_H - 0.1
  at(new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.02), basic(0x231a14)), 0, 0, front, tv)
  const sx = -panelW / 2 + 0.05 + SCREEN_W / 2
  at(new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06, 0.03), dark), sx, 0.02, front + 0.012, tv)
  const screenTexDefault = posterOf(works[0])
  const screenMat = basic(0xffffff, { map: screenTexDefault, toneMapped: false })
  const screen = at(new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), screenMat), sx, 0.02, front + 0.03, tv)
  const overlayCanvas = document.createElement('canvas')
  overlayCanvas.width = 640
  overlayCanvas.height = 400
  const overlayTex = new THREE.CanvasTexture(overlayCanvas)
  overlayTex.colorSpace = THREE.SRGBColorSpace
  overlayTex.anisotropy = 4
  at(new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), basic(0xffffff, { map: overlayTex, transparent: true, depthWrite: false, toneMapped: false })), sx, 0.02, front + 0.032, tv)
  const kx = panelW / 2 - 0.08
  for (const ky of [0.2, 0.04]) {
    const knob = at(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.04, 24), brass), kx, ky, front + 0.03, tv)
    knob.rotation.x = Math.PI / 2
  }
  for (let k = 0; k < 6; k++) at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.01), basic(0x0d0a08)), kx, -0.12 - k * 0.035, front + 0.016, tv)
  // stubby feet, and rabbit-ear antennae
  for (const s of [-1, 1]) at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.4), walnut), s * (TV_W / 2 - 0.14), -TV_H / 2 - 0.02, 0, tv)
  at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, TAU, 0, Math.PI / 2), dark), 0, TV_H / 2, -0.05, tv)
  for (const s of [-1, 1]) {
    const len = 0.62
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, len, 8), brass)
    ant.position.set(s * Math.sin(0.5) * len / 2, TV_H / 2 + 0.03 + Math.cos(0.5) * len / 2, -0.05)
    ant.rotation.z = -s * 0.5
    tv.add(ant)
    at(new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), brass), s * Math.sin(0.5) * len, TV_H / 2 + 0.03 + Math.cos(0.5) * len, -0.05, tv)
  }
  // the screen's light on the wall behind, and a warm picture light over the whole piece
  const tvWash = add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), additive(wash, 0x9fb6cc, 0.16)), x, tvY * SCALE, wallZ + 0.01)
  const warmWash = add(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.2), additive(wash, 0xffd9a0, 0.16)), x, 2.3, wallZ + 0.006)

  // ---------- the carousel of framed works ----------
  const carousel = new THREE.Group()
  at(carousel, 0, 0, 0)
  const N = works.length
  const step = TAU / N
  at(new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.014, 8, 128), brass), 0, 0.14, 0, carousel).rotation.x = Math.PI / 2
  at(new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.01, 8, 128), brass), 0, FRAME_Y + FRAME_H / 2 + 0.05, 0, carousel).rotation.x = Math.PI / 2
  const frameGeo = new THREE.BoxGeometry(FRAME_W + 0.04, FRAME_H + 0.04, 0.02)
  const posterGeo = new THREE.PlaneGeometry(FRAME_W, FRAME_H)
  const postGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6)
  const hitTargets = []
  const frames = works.map((p, i) => {
    const holder = new THREE.Group()
    holder.rotation.y = i * step
    carousel.add(holder)
    const f = new THREE.Group()
    at(f, 0, FRAME_Y, RING_R, holder)
    f.add(new THREE.Mesh(frameGeo, brass))
    const mat = basic(0xb8b8b8, { map: posterOf(p) })
    const poster = at(new THREE.Mesh(posterGeo, mat), 0, 0, 0.012, f)
    poster.userData = { wing: p.wing, slug: p.slug }
    hitTargets.push(poster)
    // posts down to the lower ring and up to the upper one
    const below = FRAME_Y - FRAME_H / 2 - 0.02 - 0.14
    const lower = at(new THREE.Mesh(postGeo, brass), 0, 0.14 + below / 2, RING_R - 0.012, holder)
    lower.scale.y = below
    const upper = at(new THREE.Mesh(postGeo, brass), 0, FRAME_Y + FRAME_H / 2 + 0.035, RING_R - 0.012, holder)
    upper.scale.y = 0.05
    return { p, f, mat, lift: 0, hover: 0 }
  })
  // the TV can be clicked too: it stands for whatever it's showing
  const tvHit = new THREE.Mesh(new THREE.BoxGeometry(TV_W + 0.2, TV_H + 0.3, TV_D), new THREE.MeshBasicMaterial({ visible: false }))
  tv.add(tvHit)
  tvHit.userData = { wing: works[0].wing, slug: works[0].slug, tv: true }
  hitTargets.push(tvHit)

  // ---------- the picture: a video of the current work, static between channels ----------
  const noise = document.createElement('canvas')
  noise.width = 160
  noise.height = 100
  const noiseCtx = noise.getContext('2d')
  const noiseImg = noiseCtx.createImageData(noise.width, noise.height)
  const noiseTex = new THREE.CanvasTexture(noise)
  noiseTex.colorSpace = THREE.SRGBColorSpace
  const paintNoise = () => {
    const d = noiseImg.data
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() * 255
      d[i] = d[i + 1] = d[i + 2] = v
      d[i + 3] = 255
    }
    noiseCtx.putImageData(noiseImg, 0, 0)
    noiseTex.needsUpdate = true
  }

  let video = null
  let videoTex = null
  if (playVideo) {
    video = document.createElement('video')
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'auto'
    video.setAttribute('aria-hidden', 'true')
    videoTex = new THREE.VideoTexture(video)
    videoTex.colorSpace = THREE.SRGBColorSpace
  }

  let channel = -1 // index of the work on the TV
  let staticLeft = 0
  let active = false
  const paintOverlay = () => {
    drawOverlay(overlayCanvas.getContext('2d'), overlayCanvas.width, overlayCanvas.height, works[channel], channel + 1)
    overlayTex.needsUpdate = true
  }
  document.fonts.load("700 40px 'Pixelify Sans'").then(() => channel >= 0 && paintOverlay(), () => {})

  function showPicture() {
    const p = works[channel]
    const ready = video && video.dataset.slug === p.slug && video.readyState >= 2
    screenMat.map = ready ? videoTex : posterOf(p)
    screenMat.needsUpdate = true
  }

  function tune(i) {
    if (i === channel) return
    channel = i
    const p = works[i]
    tvHit.userData.wing = p.wing
    tvHit.userData.slug = p.slug
    paintOverlay()
    if (video) {
      video.dataset.slug = p.slug
      video.src = videoSrc(p)
      if (active) video.play().catch(() => {})
    }
    if (reducedMotion) return showPicture()
    staticLeft = STATIC
    screenMat.map = noiseTex
    screenMat.needsUpdate = true
  }
  if (video) video.addEventListener('loadeddata', () => staticLeft <= 0 && showPicture())
  tune(0)

  // ---------- motion ----------
  let angle = 0 // the carousel's turn
  let speed = 1 // eases to 0 while the visitor points at it
  let hovered = null // { slug, tv } under the pointer
  let tuneTimer = 0
  const frontIndex = () => ((Math.round(-angle / step) % N) + N) % N

  return {
    hitTargets,
    lights: [
      [tvWash.material, 0.16, 0.26],
      [warmWash.material, 0.16, 0.28],
    ],
    /** Point at a frame (it lifts, the carousel stops and the TV tunes to it) or at the TV. */
    setHover(hit) {
      hovered = hit && hit.slug ? hit : null
      clearTimeout(tuneTimer)
      if (hovered && !hovered.tv) {
        const i = works.findIndex((p) => p.slug === hovered.slug)
        tuneTimer = setTimeout(() => tune(i), 120)
      }
    },
    /** What a hit stands for, for the pointer's label. */
    labelOf(hit) {
      const p = works.find((w) => w.slug === hit.slug)
      if (!p) return null
      return { title: p.title, sub: p.wing === 'arena' ? `Built for ${p.competition}, in the Arena` : 'In the Studio' }
    },
    update(dt, isActive) {
      if (isActive !== active) {
        active = isActive
        if (video) (active ? video.play() : Promise.resolve(video.pause())).catch(() => {})
      }
      if (!active) return
      if (!reducedMotion) {
        speed += ((hovered ? 0 : 1) - speed) * (1 - Math.exp(-dt * 6))
        angle -= (step / HOLD) * speed * dt
        carousel.rotation.y = angle
      }
      if (!hovered) {
        const i = frontIndex()
        if (i !== channel) tune(i)
      }
      if (staticLeft > 0) {
        staticLeft -= dt
        paintNoise()
        if (staticLeft <= 0) showPicture()
      }
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 8)
      for (let i = 0; i < N; i++) {
        const fr = frames[i]
        const a = wrap(angle + i * step)
        const atFront = Math.exp(-((a / (step * 0.7)) ** 2))
        const isHover = hovered && !hovered.tv && hovered.slug === fr.p.slug ? 1 : 0
        fr.lift += (Math.max(atFront, isHover) - fr.lift) * k
        fr.f.position.y = FRAME_Y + 0.07 * fr.lift
        fr.f.scale.setScalar(1 + 0.1 * fr.lift)
        fr.mat.color.setScalar(0.72 + 0.28 * fr.lift)
      }
    },
  }
}
