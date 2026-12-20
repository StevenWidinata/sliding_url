// The two features either side of the foyer's main door.
// Right: the Arena's door, a computer station in a slate alcove behind a steel frame, under a lit
// sign in the wing's colour. Its monitor shows the Arena's desktop; walking in sits you down at it.
// Left: a directory board naming both wings, each line a way in.
// Both are drawn in the door's local space (x along the wall, y up, z out toward the visitor).
import * as THREE from 'three'
import { canvasTexture, shade } from './materials.js'
import { posterSrc } from './posters.js'

const SCREEN_OFF = '#101316' // the walk ends on a dark screen, which the Arena then powers on
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`

// ---------- the Arena desktop, painted for the monitor ----------
/** A still of the Arena's desktop (folders, wallpaper lettering, taskbar), laid out like the page. */
function drawDesktop(ctx, w, h, competitions, images) {
  const s = w / 1440 // the page is laid out at 1440 wide
  const bar = 48 * s
  // the two-colour dither of the wallpaper
  const tile = document.createElement('canvas')
  tile.width = tile.height = 4
  const t = tile.getContext('2d')
  t.fillStyle = '#3a434c'
  t.fillRect(0, 0, 4, 4)
  t.fillStyle = '#404a54'
  t.fillRect(0, 0, 2, 2)
  t.fillRect(2, 2, 2, 2)
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')
  ctx.fillRect(0, 0, w, h)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'right'
  ctx.fillStyle = '#46505b'
  ctx.font = `700 ${Math.round(260 * s)}px 'Pixelify Sans', monospace`
  ctx.fillText('Arena', w - 32 * s, h - bar - 64 * s)

  ctx.textAlign = 'center'
  competitions.forEach((c, i) => {
    const cx = 16 * s + 60 * s
    const top = 24 * s + 12 * s + i * 109 * s
    const fw = 72 * s
    const fh = 56 * s
    const fx = cx - fw / 2
    // back of the folder with its tab
    ctx.fillStyle = '#c3a874'
    ctx.beginPath()
    ctx.moveTo(fx, top)
    ctx.lineTo(fx + fw * 0.38, top)
    ctx.lineTo(fx + fw * 0.46, top + fh * 0.12)
    ctx.lineTo(fx + fw, top + fh * 0.12)
    ctx.lineTo(fx + fw, top + fh)
    ctx.lineTo(fx, top + fh)
    ctx.fill()
    // the screenshot sticking out
    const img = images[i]
    ctx.save()
    ctx.translate(fx + 8 * s + 28 * s, top + 10 * s + 17 * s)
    ctx.rotate(-0.07)
    ctx.fillStyle = '#f6f4ef'
    ctx.fillRect(-30 * s, -19.5 * s, 60 * s, 39 * s)
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, -28 * s, -17.5 * s, 56 * s, 35 * s)
    ctx.restore()
    // the front
    const fg = ctx.createLinearGradient(0, top + 22 * s, 0, top + fh)
    fg.addColorStop(0, '#dcc493')
    fg.addColorStop(1, '#d2b984')
    ctx.fillStyle = fg
    ctx.fillRect(fx, top + 22 * s, fw, fh - 22 * s)
    ctx.fillStyle = '#1a1e22'
    ctx.font = `500 ${Math.round(14 * s)}px 'Pixelify Sans', monospace`
    ctx.fillText(c.name, cx + s, top + fh + 22 * s)
    ctx.fillStyle = '#f3f1ec'
    ctx.fillText(c.name, cx, top + fh + 21 * s)
  })

  // the plastic taskbar
  const bar2 = 44 * s
  ctx.fillStyle = '#d6d1c6'
  ctx.fillRect(0, h - bar2, w, bar2)
  ctx.fillStyle = '#f6f3ec'
  ctx.fillRect(0, h - bar2, w, 2 * s)
  ctx.fillStyle = '#8f897d'
  ctx.fillRect(4 * s, h - bar2 + 5 * s + 32 * s, 86 * s, 2 * s)
  ctx.fillRect(4 * s + 84 * s, h - bar2 + 5 * s, 2 * s, 34 * s)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#1e2227'
  ctx.font = `700 ${Math.round(14 * s)}px 'Pixelify Sans', monospace`
  ctx.fillText('Arena', 36 * s, h - bar2 / 2 + 5 * s)
  ctx.textAlign = 'right'
  ctx.font = `500 ${Math.round(14 * s)}px 'Pixelify Sans', monospace`
  ctx.fillText('Back to the Studio', w - 56 * s, h - bar2 / 2 + 5 * s)
}

/** The wing's name on a lit sign, white on its colour. */
function drawSign(ctx, w, h, wing, sub) {
  ctx.fillStyle = wing.tint
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, 'rgba(255,255,255,0.1)')
  g.addColorStop(1, 'rgba(0,0,0,0.12)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fbf6f2'
  ctx.font = '600 150px Archivo, sans-serif'
  ctx.fillText(wing.name, w / 2, h * 0.6)
  ctx.fillStyle = 'rgba(251, 246, 242, 0.78)'
  ctx.font = '500 52px Archivo, sans-serif'
  ctx.fillText(sub, w / 2, h * 0.86)
}

/**
 * The Arena's door: a steel-framed alcove with a desk and a monitor showing the Arena's desktop.
 * @returns hover lights, the hit area, and where to sit to look straight into the screen
 */
export function arenaStation({ add, thin, basic, additive, wash, x, wing, works, wallZ, w: W, h: H, depth }) {
  const competitions = [...new Set(works.map((p) => p.competition))].map((name) => ({
    name,
    works: works.filter((p) => p.competition === name),
  }))
  const backZ = wallZ - depth

  // ---------- the alcove: slate walls lit from the screen, a strip light along the top ----------
  const fromTop = (lo, hi) => (px, py) => lo + (hi - lo) * Math.min(1, Math.max(0, py / H + 0.5))
  add(new THREE.Mesh(shade(new THREE.PlaneGeometry(W, H, 1, 8), fromTop(0.7, 1)), basic(0x2b3238, { vertexColors: true })), x, H / 2, backZ)
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(shade(new THREE.PlaneGeometry(depth, H, 1, 8), fromTop(0.6, 0.9)), basic(0x22282d, { vertexColors: true }))
    side.rotation.y = -s * Math.PI / 2
    add(side, x + (s * W) / 2, H / 2, backZ + depth / 2)
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, depth), basic(0x15191c))
  top.rotation.x = Math.PI / 2
  add(top, x, H, backZ + depth / 2)
  const sill = new THREE.Mesh(new THREE.PlaneGeometry(W, depth), basic(0x1c2125))
  sill.rotation.x = -Math.PI / 2
  add(sill, x, 0.004, backZ + depth / 2)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.025, 0.04), basic(0xdfe7ee)), x, H - 0.05, backZ + depth * 0.5)
  const stripWash = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 1.05, 1.4), additive(wash, 0xcfdbe6, 0.12)), x, H - 0.55, backZ + 0.004)

  // ---------- desk, monitor, keyboard ----------
  const DESK_Y = 0.74
  const deskD = depth - 0.12
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.035, deskD), basic(0x4a4038)), x, DESK_Y, backZ + deskD / 2)
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.012, 0.012), basic(0x6a5c50)), x, DESK_Y + 0.012, backZ + deskD)
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.03, DESK_Y, 0.03), basic(0x1a1d20)), x + s * (W / 2 - 0.14), DESK_Y / 2, backZ + deskD - 0.06)

  const SW = 0.88 // screen, 16:10 like the page
  const SH = SW / 1.6
  const screenZ = backZ + 0.16
  const screenY = DESK_Y + 0.11 + SH / 2
  const bezel = basic(0x14171a)
  add(new THREE.Mesh(new THREE.BoxGeometry(SW + 0.04, SH + 0.04, 0.03), bezel), x, screenY, screenZ - 0.016)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.03), bezel), x, DESK_Y + 0.07, screenZ - 0.05)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.16), bezel), x, DESK_Y + 0.024, screenZ - 0.03)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.014, 0.14), basic(0x23272b)), x, DESK_Y + 0.025, screenZ + 0.26)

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
    drawDesktop(desktopCanvas.getContext('2d'), desktopCanvas.width, desktopCanvas.height, competitions, images)
    screenTex.needsUpdate = true
  }
  paintScreen()
  images.forEach((img) => img.addEventListener('load', paintScreen))
  const screenMat = basic(0xdddddd, { map: screenTex, toneMapped: false })
  add(new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat), x, screenY, screenZ)
  // the screen's cool light on the wall behind it and on the desk
  const screenWash = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), additive(wash, 0x9fb6cc, 0.22)), x, screenY, backZ + 0.006)
  const deskGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, deskD), additive(wash, 0xb7c8d8, 0.14))
  deskGlow.rotation.x = -Math.PI / 2
  add(deskGlow, x, DESK_Y + 0.02, backZ + deskD / 2)

  // ---------- steel frame ----------
  const steel = basic(0x2c3136)
  const edge = basic(0x6b747c)
  const F = 0.12
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(F, H + F, 0.1), steel), x + s * (W / 2 + F / 2), (H + F) / 2, wallZ + 0.05)
  add(new THREE.Mesh(new THREE.BoxGeometry(W + F * 2, F, 0.1), steel), x, H + F / 2, wallZ + 0.05)
  thin(0.012, H, x - W / 2, H / 2, wallZ + 0.105, edge)
  thin(0.012, H, x + W / 2, H / 2, wallZ + 0.105, edge)
  thin(W, 0.012, x, H, wallZ + 0.105, edge)

  // ---------- the lit sign ----------
  const SIGN_W = 1.9
  const SIGN_H = SIGN_W * 0.3
  const signTex = canvasTexture(1024, 307, (ctx, cw, ch) => drawSign(ctx, cw, ch, wing, `${count(works.length, 'project')} built for competitions`))
  signTex.anisotropy = 4
  const signY = H + F + 0.36 + SIGN_H / 2
  add(new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.06, SIGN_H + 0.06, 0.08), basic(0x3d1a15)), x, signY, wallZ + 0.04)
  const signMat = basic(0xffffff, { map: signTex, toneMapped: false })
  add(new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), signMat), x, signY, wallZ + 0.081)
  const signGlow = add(new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W * 2.2, SIGN_H * 3.2), additive(wash, 0xc2513f, 0.14)), x, signY, wallZ + 0.003)
  Promise.all([document.fonts.load('600 80px Archivo'), document.fonts.load("700 40px 'Pixelify Sans'")]).then(() => {
    const ctx = signTex.image.getContext('2d')
    drawSign(ctx, signTex.image.width, signTex.image.height, wing, `${count(works.length, 'project')} built for competitions`)
    signTex.needsUpdate = true
    paintScreen()
  }, () => {})

  return {
    lights: [
      [screenWash.material, 0.22, 0.4],
      [deskGlow.material, 0.14, 0.26],
      [stripWash.material, 0.12, 0.2],
      [signGlow.material, 0.14, 0.26],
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

// ---------- the directory board ----------
function drawDirectory(ctx, w, h, rows) {
  ctx.fillStyle = '#231c17'
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, 'rgba(255,230,190,0.07)')
  g.addColorStop(1, 'rgba(0,0,0,0.15)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const pad = w * 0.11
  const rowH = h / rows.length
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  rows.forEach((r, i) => {
    const y = i * rowH
    if (i) {
      ctx.fillStyle = 'rgba(216, 178, 106, 0.4)'
      ctx.fillRect(pad, y, w - pad * 2, 3)
    }
    ctx.fillStyle = '#e9d6ae'
    ctx.font = '500 120px Archivo, sans-serif'
    ctx.fillText(r.name, pad, y + rowH * 0.52)
    ctx.fillStyle = 'rgba(239, 230, 214, 0.72)'
    ctx.font = 'italic 400 54px Newsreader, Georgia, serif'
    ctx.fillText(r.line1, pad, y + rowH * 0.72)
    ctx.fillText(r.line2, pad, y + rowH * 0.86)
  })
}

/** A dark wooden board in a brass edge naming each wing and the way to it; each row is clickable. */
export function directoryBoard({ add, thin, basic, additive, wash, brass, x, wallZ, rows }) {
  const BW = 2.0
  const BH = 2.3
  const y = 2.45
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * BH) / BW)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const paint = () => {
    drawDirectory(c.getContext('2d'), c.width, c.height, rows)
    tex.needsUpdate = true
  }
  paint()
  Promise.all([document.fonts.load('500 80px Archivo'), document.fonts.load('italic 400 40px Newsreader')]).then(paint, () => {})
  add(new THREE.Mesh(new THREE.BoxGeometry(BW + 0.08, BH + 0.08, 0.05), brass), x, y, wallZ + 0.025)
  add(new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), basic(0xffffff, { map: tex })), x, y, wallZ + 0.052)
  thin(BW + 0.4, 0.04, x, y + BH / 2 + 0.3, wallZ + 0.06, brass) // the picture light's bar
  const glow = add(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.6), additive(wash, 0xffd9a0, 0.2)), x, y + 0.2, wallZ + 0.002)
  const rowH = BH / rows.length
  return {
    lights: [[glow.material, 0.2, 0.34]],
    /** One hit area per row, top to bottom: { x, y, w, h } */
    rows: rows.map((r, i) => ({ wing: r.wing, x, y: y + BH / 2 - rowH * (i + 0.5), w: BW, h: rowH })),
  }
}
