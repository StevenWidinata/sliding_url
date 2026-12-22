// The Arena's door, to the right of the foyer's main door: an opening onto the Arena's cobalt sky,
// a pixel mural with a rocket and a satellite behind a cream desk, in a cream frame with stepped pixel
// corners, under a lit pixel sign. Its monitor shows the Arena's desktop; walking in sits you down at it.
// Drawn in the door's local space (x along the wall, y up, z out toward the visitor).
import * as THREE from 'three'
import { canvasTexture, shade } from './materials.js'
import { posterSrc } from './posters.js'
import { drawStill, sprite, paint, C } from './arenaArt.js'

const SCREEN_OFF = '#0b1140' // the walk ends on a dark blue screen, which the Arena's stars then cross
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const PIXEL = "'Jersey 15', ui-monospace, monospace"

/** A canvas drawn at pixel-art size and shown with hard edges. */
function pixelTexture(w, h, draw) {
  const t = canvasTexture(w, h, draw)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  return t
}

/** The Arena's sky in a few dithered bands, pixel stars, and its toys drifting about. 1 px = 1 cm. */
function drawMural(ctx, w, h) {
  const bands = ['#0d1238', '#111c78', '#1731ad', '#2346e8', '#3a5cf2', '#4f74ff']
  const bh = h / bands.length
  bands.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.fillRect(0, Math.floor(i * bh), w, Math.ceil(bh) + 1)
    if (!i) return
    // a two-pixel checker where one band meets the next
    ctx.fillStyle = bands[i - 1]
    const y0 = Math.floor(i * bh)
    for (let y = y0; y < y0 + 4; y++) for (let x = (y % 2); x < w; x += 2) ctx.fillRect(x, y, 1, 1)
  })
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * w)
    const y = Math.floor(rnd() * h * 0.8)
    ctx.fillStyle = i % 4 ? '#c9d4ff' : '#ffffff'
    const big = i % 9 === 0
    if (big) {
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    } else ctx.fillRect(x, y, 1, 1)
  }
  // kept to the middle and right: from where the visitor stands, the left side wall hides the left edge
  paint(ctx, sprite('satellite'), 62, 18, 2)
  paint(ctx, sprite('rocket'), w - 56, 52, 2)
  paint(ctx, sprite('ufo'), 74, 108, 2)
  paint(ctx, sprite('coin'), w - 46, 126, 1)
  // a small planet's rim along the bottom, where the desk stands
  ctx.fillStyle = C.e
  ctx.beginPath()
  ctx.ellipse(w / 2, h + 160, w * 1.1, 200, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = C.s
  for (let x = 6; x < w; x += 14) ctx.fillRect(x, h - 34 + Math.round(((x - w / 2) / w) ** 2 * 60), 4, 2)
}

/** The wing's name on a lit pixel sign: cream on the Arena's cobalt, in an ink border. */
function drawSign(ctx, w, h, wing, sub) {
  ctx.fillStyle = C.k
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = C.b
  ctx.fillRect(10, 10, w - 20, h - 20)
  ctx.fillStyle = C.B
  for (let y = h - 30; y < h - 10; y += 4) for (let x = 10 + ((y >> 2) % 2) * 4; x < w - 10; x += 8) ctx.fillRect(x, y, 4, 4)
  ctx.fillStyle = '#4f74ff'
  ctx.fillRect(10, 10, w - 20, 6)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `400 190px ${PIXEL}`
  ctx.fillStyle = C.k
  ctx.fillText(wing.name, w / 2 + 10, h * 0.62 + 10)
  ctx.fillStyle = C.c
  ctx.fillText(wing.name, w / 2, h * 0.62)
  ctx.font = `400 58px ${PIXEL}`
  ctx.fillStyle = '#cdd8ff'
  ctx.fillText(sub, w / 2, h * 0.86)
}

/** A pixel sprite cut out on a plane, standing up: its feet at y = 0. */
function spritePlane(name, px, basic) {
  const g = sprite(name)
  const tex = pixelTexture(g.w, g.h, (ctx) => paint(ctx, g, 0, 0, 1))
  const geo = new THREE.PlaneGeometry(g.w * px, g.h * px)
  geo.translate(0, (g.h * px) / 2, 0)
  return new THREE.Mesh(geo, basic(0xffffff, { map: tex, alphaTest: 0.5, toneMapped: false }))
}

/**
 * The Arena's door: an alcove painted with the Arena's sky, with a desk and a monitor showing its desktop.
 * @returns hover lights, the hit area, and where to sit to look straight into the screen
 */
export function arenaStation({ add, thin, basic, additive, wash, x, wing, works, wallZ, w: W, h: H, depth }) {
  const competitions = [...new Set(works.map((p) => p.competition))].map((name) => ({
    name,
    works: works.filter((p) => p.competition === name),
  }))
  const backZ = wallZ - depth

  // ---------- the alcove: the Arena's sky painted on the back, deep blue sides, a strip light ----------
  const fromTop = (lo, hi) => (px, py) => lo + (hi - lo) * Math.min(1, Math.max(0, py / H + 0.5))
  const mural = pixelTexture(Math.round(W * 100), Math.round(H * 100), drawMural)
  add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), basic(0xd8dcf0, { map: mural, toneMapped: false })), x, H / 2, backZ)
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(shade(new THREE.PlaneGeometry(depth, H, 1, 8), fromTop(1, 0.55)), basic(0x1f3cc4, { vertexColors: true }))
    side.rotation.y = -s * Math.PI / 2
    add(side, x + (s * W) / 2, H / 2, backZ + depth / 2)
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, depth), basic(0x0d1238))
  top.rotation.x = Math.PI / 2
  add(top, x, H, backZ + depth / 2)
  const sill = new THREE.Mesh(new THREE.PlaneGeometry(W, depth), basic(0xb9b4a4))
  sill.rotation.x = -Math.PI / 2
  add(sill, x, 0.004, backZ + depth / 2)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.025, 0.04), basic(0xdfe7ee)), x, H - 0.05, backZ + depth * 0.5)
  const stripWash = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 1.05, 1.4), additive(wash, 0xcfdbe6, 0.08)), x, H - 0.55, backZ + 0.004)

  // ---------- desk, monitor, keyboard: Game Finder's cream paper and ink ----------
  const DESK_Y = 0.74
  const deskD = depth - 0.12
  const ink = basic(0x0d1238)
  const cream = basic(0xe9e6da)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.035, deskD), cream), x, DESK_Y, backZ + deskD / 2)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.15, 0.014, 0.014), ink), x, DESK_Y - 0.004, backZ + deskD + 0.001)
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.035, DESK_Y, 0.035), ink), x + s * (W / 2 - 0.14), DESK_Y / 2, backZ + deskD - 0.06)

  const SW = 0.88 // screen, 16:10 like the page
  const SH = SW / 1.6
  const screenZ = backZ + 0.16
  const screenY = DESK_Y + 0.11 + SH / 2
  add(new THREE.Mesh(new THREE.BoxGeometry(SW + 0.07, SH + 0.07, 0.03), ink), x, screenY, screenZ - 0.017)
  add(new THREE.Mesh(new THREE.BoxGeometry(SW + 0.05, SH + 0.05, 0.03), cream), x, screenY, screenZ - 0.015)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.03), cream), x, DESK_Y + 0.07, screenZ - 0.05)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.16), ink), x, DESK_Y + 0.024, screenZ - 0.03)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.016, 0.14), basic(0xd9d4c2)), x, DESK_Y + 0.026, screenZ + 0.26)
  // a cat on the desk and the trophy, as on the Arena's planet
  const cat = spritePlane('cat1', 0.011, basic)
  add(cat, x - SW / 2 - 0.12, DESK_Y + 0.018, screenZ + 0.12)
  const cup = spritePlane('trophy', 0.012, basic)
  add(cup, x + SW / 2 + 0.1, DESK_Y + 0.018, screenZ + 0.06)

  const desktopCanvas = document.createElement('canvas')
  desktopCanvas.width = 1280
  desktopCanvas.height = 800
  const screenTex = new THREE.CanvasTexture(desktopCanvas)
  screenTex.colorSpace = THREE.SRGBColorSpace
  screenTex.anisotropy = 4
  const images = competitions.map((c) => {
    const img = new Image()
    img.decoding = 'async'
    img.src = posterSrc(c.works[0])
    return img
  })
  const paintScreen = () => {
    drawStill(desktopCanvas.getContext('2d'), desktopCanvas.width, desktopCanvas.height, { names: competitions.map((c) => c.name), images })
    screenTex.needsUpdate = true
  }
  paintScreen()
  images.forEach((img) => img.addEventListener('load', paintScreen))
  const screenMat = basic(0xdddddd, { map: screenTex, toneMapped: false })
  add(new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat), x, screenY, screenZ)
  // the screen's cool light on the wall behind it and on the desk
  const screenWash = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), additive(wash, 0x5f82ff, 0.34)), x, screenY, backZ + 0.006)
  const deskGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, deskD), additive(wash, 0x6f90ff, 0.24))
  deskGlow.rotation.x = -Math.PI / 2
  add(deskGlow, x, DESK_Y + 0.02, backZ + deskD / 2)

  // ---------- cream frame, with stepped pixel corners at the top ----------
  const F = 0.12
  const frameZ = wallZ + 0.05
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(F, H + F, 0.1), cream), x + s * (W / 2 + F / 2), (H + F) / 2, frameZ)
  add(new THREE.Mesh(new THREE.BoxGeometry(W + F * 2, F, 0.1), cream), x, H + F / 2, frameZ)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const size = F * (k ? 1 : 2)
      add(new THREE.Mesh(new THREE.BoxGeometry(F, size, 0.1), cream), x + s * (W / 2 - F / 2 - k * F), H - size / 2, frameZ)
    }
  }
  // ink edge on the frame's inner line, following the steps
  const inner = [
    [-W / 2, 0, -W / 2, H - 2 * F],
    [-W / 2, H - 2 * F, -W / 2 + F, H - 2 * F],
    [-W / 2 + F, H - 2 * F, -W / 2 + F, H - F],
    [-W / 2 + F, H - F, -W / 2 + 2 * F, H - F],
    [-W / 2 + 2 * F, H - F, -W / 2 + 2 * F, H],
    [-W / 2 + 2 * F, H, 0, H],
  ]
  for (const s of [-1, 1]) {
    for (const [x1, y1, x2, y2] of inner) {
      const w = Math.abs(x2 - x1) || 0.016
      const h = Math.abs(y2 - y1) || 0.016
      thin(w + (y1 === y2 ? 0.016 : 0), h, x + s * (x1 + x2) / 2, (y1 + y2) / 2, frameZ + 0.051, ink)
    }
  }

  // ---------- the lit sign ----------
  const SIGN_W = 1.9
  const SIGN_H = SIGN_W * 0.3
  const sub = `${count(works.length, 'project')} built for competitions`
  const signTex = canvasTexture(1024, 307, (ctx, cw, ch) => drawSign(ctx, cw, ch, wing, sub))
  signTex.anisotropy = 4
  const signY = H + F + 0.36 + SIGN_H / 2
  add(new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.04, SIGN_H + 0.04, 0.08), ink), x, signY, wallZ + 0.04)
  const signMat = basic(0xffffff, { map: signTex, toneMapped: false })
  add(new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), signMat), x, signY, wallZ + 0.081)
  const signGlow = add(new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W * 2.2, SIGN_H * 3.2), additive(wash, 0x4f74ff, 0.16)), x, signY, wallZ + 0.003)
  Promise.all([document.fonts.load('600 80px Archivo'), document.fonts.load(`400 40px ${PIXEL}`)]).then(() => {
    const ctx = signTex.image.getContext('2d')
    drawSign(ctx, signTex.image.width, signTex.image.height, wing, sub)
    signTex.needsUpdate = true
    paintScreen()
  }, () => {})

  return {
    lights: [
      [screenWash.material, 0.34, 0.55],
      [deskGlow.material, 0.24, 0.4],
      [stripWash.material, 0.08, 0.16],
      [signGlow.material, 0.16, 0.3],
    ],
    /** Brighten the screen with the hover (0..1). */
    setHover(k) {
      screenMat.color.setScalar(0.87 + 0.13 * k)
    },
    hit: { w: W + F * 2 + 0.3, h: signY + SIGN_H / 2 + 0.1 },
    /** Sitting at the screen: its centre and size, so the camera can fill the view with it. */
    screen: { x, y: screenY, z: screenZ, w: SW, h: SH },
    veil: SCREEN_OFF,
  }
}
