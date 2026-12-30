// The Toolbox's vending machine: a red enamel cabinet with a lit sign, three shelves of three coils
// behind glass, a control panel and a pickup flap. Each project stands on its coil as a snack.
// Built around its own origin: x across, y up from the floor, z out toward the visitor, glass at z = 0.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasTexture } from './materials.js'
import { CODES } from './projects.js'
import { GUM, PAIL, snackOf, TUBE } from './toolboxArt.js'

const TAU = Math.PI * 2

/** Where everything is, in metres. */
export const MACHINE = {
  w: 2.2, h: 2.46, depth: 0.7,
  glass: { x: -0.27, y: 1.23, w: 1.5, h: 1.44 },
  panel: { x: 0.79, y: 1.27, w: 0.44, h: 1.3 },
  flap: { x: -0.27, y: 0.27, w: 1.02, h: 0.24 },
  sign: { x: 0, y: 2.2, w: 1.98, h: 0.3 },
  col: 0.5, row: 0.455,
}
const { glass: G, panel: P, flap: F } = MACHINE
const BACK = -0.6 // the inside's back wall
const LIP = -0.17 // the shelves end here: what is pushed past it falls
const REST = -0.25 // where the front snack stands

/** The floor of a slot's shelf, and its middle. */
export const slotAt = (i) => ({
  x: G.x + ((i % 3) - 1) * MACHINE.col,
  y: G.y - G.h / 2 + 0.09 + (2 - Math.floor(i / 3)) * MACHINE.row,
})

/** The marble plinth it stands on (its height), and how far it stands out of the museum's wall. */
export const PLINTH = 0.16
export const PROUD = 0.16
/** What to cut out of the wall for it, from the floor. */
export const TOOLBOX_HOLE = { w: MACHINE.w - 0.1, h: MACHINE.h + PLINTH - 0.06 }

/** The machine's glow on the wall around it: a W by H sheet, origin at the middle of its foot, with the machine cut out. */
export function haloGeometry(w, h, y) {
  const at = (pts) => pts.map(([a, b]) => new THREE.Vector2(a, b))
  const sheet = new THREE.Shape(at([[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2]]))
  const r = TOOLBOX_HOLE.w / 2
  const top = TOOLBOX_HOLE.h - PLINTH
  sheet.holes.push(new THREE.Path(at([[-r, 0], [-r, top], [r, top], [r, 0]])))
  const geo = new THREE.ShapeGeometry(sheet)
  const { position, uv } = geo.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, (position.getY(i) - y) / h + 0.5)
  return geo
}

/** Where to stand for a page of W by H: the point on the glass you face, and how tall the view is there. */
export function standAt(W, H) {
  const aspect = W / H
  if (W < 720 || aspect < 0.95) {
    // the glass fills the width; the page lays out a real keypad under it
    const tall = (MACHINE.glass.w + 0.2) / aspect
    return { portrait: true, tall, x: MACHINE.glass.x, y: MACHINE.h + 0.04 + (72 / H) * tall - tall / 2 }
  }
  return { portrait: false, tall: Math.max(2.72, 2.5 / aspect), x: 0, y: 1.2 }
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

/** A pillow bag: two skins that bulge in the middle and meet flat at the edges and crimped ends. */
function bagGeometry(w, h, d) {
  const skin = (side) => {
    const g = new THREE.PlaneGeometry(w, h, 14, 18)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) / w) * 2
      const v = (pos.getY(i) / h) * 2
      const puff = Math.max(0, 1 - u ** 4) ** 0.6 * Math.max(0, 1 - (Math.abs(v) / 0.9) ** 3.2) ** 0.7
      const crease = 0.004 * Math.sin(u * 9 + v * 3) * (1 - puff)
      pos.setZ(i, side * (puff * (d / 2) + 0.001) + crease)
      pos.setX(i, pos.getX(i) * (1 - 0.05 * puff))
    }
    if (side < 0) g.index.array.reverse()
    g.computeVertexNormals()
    return g
  }
  return [skin(1), skin(-1)]
}

/** A squeeze tube's skin from y0 to y1: round at the shoulder, pressed flat at the crimp. The front half and the back half. */
function tubeGeometry(w, d, y0, y1) {
  const foot = (w * TUBE.foot) / 2
  const skin = (side) => {
    const g = new THREE.PlaneGeometry(1, 1, 24, 24)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const v = pos.getY(i) + 0.5
      const a = pos.getX(i) * Math.PI
      const flat = Math.min(1, v / (1 - TUBE.crimp))
      const shoulder = v < 0.06 ? 0.72 + 0.28 * Math.sqrt(1 - (1 - v / 0.06) ** 2) : 1
      const across = (foot + (w / 2 - foot) * v) * shoulder
      const deep = ((d / 2) * Math.sqrt(1 - flat ** 1.6) + 0.003) * shoulder
      pos.setXYZ(i, Math.sin(a) * across, y0 + v * (y1 - y0), side * Math.cos(a) * deep)
      g.attributes.uv.setX(i, Math.sin(a) / 2 + 0.5) // printed flat, seen from the front
    }
    if (side < 0) g.index.array.reverse()
    g.computeVertexNormals()
    return g
  }
  return [skin(1), skin(-1)]
}

/** A snack as a small group standing on y = 0, facing +z. */
function makeSnack(p, mats) {
  const s = snackOf(p)
  const [w, h, d] = s.size
  const g = new THREE.Group()
  const tex = canvasTexture(s.w, s.h, (ctx, cw, ch) => s.art(ctx, cw, ch, p))
  tex.anisotropy = 8
  // the art's lettering needs the web font: draw it again once it's in
  document.fonts.load('800 40px Archivo').then(() => {
    s.art(tex.image.getContext('2d'), s.w, s.h, p)
    tex.needsUpdate = true
  }, () => {})
  const print = mats.print(tex, s.kind)
  const side = mats.paint(s.side)
  const put = (geo, mat, y = 0) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.y = y
    g.add(m)
    return m
  }
  if (s.kind === 'bag') {
    const [front, back] = bagGeometry(w, h, d)
    put(front, print, h / 2)
    put(back, side, h / 2)
  } else if (s.kind === 'can') {
    const r = w / 2
    const wall = h - 0.05
    // the wrap's middle faces the visitor
    put(new THREE.CylinderGeometry(r, r, wall, 48, 1, true).rotateY(Math.PI), print, h / 2)
    const cap = (y0, y1) => new THREE.LatheGeometry([[r, y0], [r * 0.99, y0 + (y1 - y0) * 0.35], [r * 0.84, y1 * 0.94 + y0 * 0.06], [r * 0.84, y1], [r * 0.79, y1], [r * 0.77, y1 - (y1 - y0) * 0.25], [0, y1 - (y1 - y0) * 0.25]].map(([a, b]) => new THREE.Vector2(a, b)), 48)
    put(cap(h - 0.025, h), mats.metal)
    const foot = cap(0.025, 0)
    put(foot, mats.metalBoth)
    put(new THREE.TorusGeometry(0.014, 0.0035, 8, 20).rotateX(Math.PI / 2).translate(0, h - 0.004, 0.014), mats.metal)
  } else if (s.kind === 'bar') {
    const bare = h * 0.2
    const sleeve = h - bare
    put(new THREE.BoxGeometry(w, sleeve, d), [side, side, side, side, print, side], sleeve / 2)
    // bare chocolate at the top: a slab with raised pieces
    const slab = [box(w * 0.92, bare, d * 0.55, 0, sleeve + bare / 2, 0)]
    for (let i = 0; i < 4; i++) {
      const piece = new THREE.CylinderGeometry(w * 0.095, w * 0.144, d * 0.35, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2)
      piece.scale(1.02, 1.25, 1).translate(w * (-0.345 + i * 0.23), sleeve + bare / 2 + 0.002, d * 0.42)
      slab.push(piece)
    }
    put(mergeGeometries(slab), mats.paint('#5a3320', 0.45))
  } else if (s.kind === 'gum') {
    // a printed sleeve with five sticks poking out of its top, each with its coloured wrapper end
    const sleeve = h * GUM.sleeve
    put(new THREE.BoxGeometry(w, sleeve, d), [side, side, side, side, print, side], sleeve / 2)
    const pitch = (w * 0.9) / GUM.sticks.length
    const body = mats.paint('#f4f1ea', 0.5)
    GUM.sticks.forEach(([color, out], i) => {
      const x = -w * 0.45 + pitch * (i + 0.5)
      const sw = pitch * 0.84
      const bare = out * h
      const end = bare * 0.42
      put(box(sw, bare - end + 0.01, d * 0.6, x, 0, 0), body, sleeve + (bare - end) / 2 - 0.005)
      put(box(sw, end, d * 0.6, x, 0, 0), mats.paint(color, 0.45), sleeve + bare - end / 2)
    })
  } else if (s.kind === 'pail') {
    // a paper pail, narrower at the foot, with a wire handle standing up from its sides
    const body = h * PAIL.body
    const geo = new THREE.BoxGeometry(w, body, d, 1, 12, 1)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const k = PAIL.foot + (1 - PAIL.foot) * (pos.getY(i) / body + 0.5)
      pos.setX(i, pos.getX(i) * k)
      pos.setZ(i, pos.getZ(i) * k)
      if (geo.attributes.normal.getZ(i) > 0.5) geo.attributes.uv.setX(i, pos.getX(i) / w + 0.5) // printed flat: the taper trims the art, it doesn't squeeze it
    }
    geo.computeVertexNormals()
    put(geo, [side, side, side, side, print, side], body / 2)
    const r = w * 0.47
    const rise = (h - body + 0.015) / r
    put(new THREE.TorusGeometry(r, 0.003, 8, 40, Math.PI).scale(1, rise, 1), mats.paint(PAIL.wire, 0.35), body - 0.018)
  } else if (s.kind === 'tube') {
    const cap = h * TUBE.cap
    const [front, back] = tubeGeometry(w, d, cap, h)
    put(front, print)
    put(back, side)
    // the ribbed cap it stands on
    const r = w * 0.23
    const parts = [new THREE.CylinderGeometry(r, r * 0.92, cap, 32).translate(0, cap / 2, 0)]
    for (let i = 0; i < 20; i++) parts.push(box(0.004, cap * 0.7, 0.004, 0, cap * 0.52, r * 0.98).rotateY((i / 20) * TAU))
    put(mergeGeometries(parts), mats.paint(TUBE.color, 0.4))
  } else {
    put(new THREE.BoxGeometry(w, h, d), [side, side, side, side, print, side], h / 2)
  }
  return g
}

/** A wire coil lying along z, turning around its own axis. */
function coilGeometry() {
  const R = 0.125
  const turns = 5.5
  const len = 0.38
  const curve = new THREE.Curve()
  curve.getPoint = (t, out = new THREE.Vector3()) => out.set(Math.cos(t * turns * TAU) * R, Math.sin(t * turns * TAU) * R, (t - 1) * len)
  return new THREE.TubeGeometry(curve, 150, 0.0055, 5)
}

/** The word on the lit sign. */
function drawSign(ctx, w, h, name) {
  ctx.fillStyle = '#fbeecb'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.font = `900 ${h * 0.92}px Archivo, sans-serif`
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#a81f17'
  // as wide as the glass under it
  const left = ((G.x - G.w / 2 + 0.09 - MACHINE.sign.x) / MACHINE.sign.w + 0.5) * w
  ctx.translate(left, h * 0.82)
  ctx.scale((((G.w - 0.12) / MACHINE.sign.w) * w) / ctx.measureText(name).width, 1)
  ctx.fillText(name, 0, 0)
  ctx.restore()
}

/** The price tags on the shelves' edges, where the page's own ones sit: 700 px to the metre. */
function drawTags(ctx, w, h, works) {
  ctx.clearRect(0, 0, w, h)
  ctx.textBaseline = 'middle'
  CODES.forEach((code, i) => {
    const p = works.find((o) => o.code === code)
    const at = slotAt(i)
    const x = (at.x - G.x + G.w / 2) * 700
    const y = (G.y + G.h / 2 - at.y + 0.049) * 700
    const text = p ? p.title : 'Restocking soon'
    ctx.font = '500 30px Archivo, sans-serif'
    const tw = ctx.measureText(text).width
    const l = x - (tw + 82) / 2
    ctx.fillStyle = p ? '#fdf9ee' : '#cdbd9d'
    round(ctx, l, y - 30, tw + 82, 60, 8)
    ctx.fillStyle = p ? '#b8281f' : '#6a5a4a'
    round(ctx, l + 8, y - 21, 48, 42, 5)
    ctx.fillStyle = p ? '#231a14' : '#4b3e30'
    ctx.fillText(text, l + 66, y + 2)
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 30px Archivo, sans-serif'
    ctx.fillText(code, l + 14, y + 2)
  })
}

/** The control panel: the display and its keys. 1000 px to the metre. */
function drawPad(ctx, w, h) {
  ctx.fillStyle = '#1b1513'
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const pad = 31
  ctx.fillStyle = '#22140a'
  round(ctx, pad, pad, w - pad * 2, 158, 18)
  ctx.fillStyle = '#ffb43a'
  ctx.font = '600 46px Archivo, sans-serif'
  ctx.fillText('Type a code', w / 2, pad + 81)
  const y0 = pad + 158 + 44
  const kw = (w - pad * 3) / 2
  const kh = (h - y0 - pad * 4) / 4
  const key = (text, x, y, width, face, edge, ink, size) => {
    ctx.fillStyle = edge
    round(ctx, x, y + 20, width, kh, 40)
    ctx.fillStyle = face
    round(ctx, x, y, width, kh, 40)
    ctx.fillStyle = ink
    ctx.font = `700 ${size}px Archivo, sans-serif`
    ctx.fillText(text, x + width / 2, y + kh / 2 + 4)
  }
  ;['A', '1', 'B', '2', 'C', '3'].forEach((k, i) => key(k, pad + (i % 2) * (kw + pad), y0 + Math.floor(i / 2) * (kh + pad), kw, '#f1e8d3', '#a8977a', '#231a14', 88))
  key('Clear', pad, y0 + 3 * (kh + pad), w - pad * 2, '#b8281f', '#6a120b', '#ffffff', 57)
}
function round(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

/**
 * @param works the Toolbox's projects; each one's `code` is its slot
 * @param env reflections for the enamel, glass and metal
 * @param std makes a lit material, for a scene with materials of its own
 * @param printed print the price tags and keys on it (the Toolbox's page lays real ones over it)
 * @returns the machine's group, its slots, and what moves or lights up
 */
export function buildMachine({ works, name, env = null, std = (o) => new THREE.MeshStandardMaterial({ envMap: env, roughness: 0.5, metalness: 0, ...o }), printed = false }) {
  const root = new THREE.Group()
  const enamel = std({ color: 0xba1a12, roughness: 0.26, envMapIntensity: 0.3 })
  const enamelDark = std({ color: 0x7c1812, roughness: 0.4, envMapIntensity: 0.35 })
  const steel = std({ color: 0x9aa4ae, roughness: 0.35, metalness: 0.35, envMapIntensity: 0.6 })
  const brushed = canvasTexture(256, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#6d7680')
    g.addColorStop(0.4, '#aab2ba')
    g.addColorStop(1, '#5a626b')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = `rgba(255,255,255,${0.03 + 0.05 * ((y * 7) % 5) / 5})`
      ctx.fillRect(0, y, w, 1)
    }
  })
  const plate = std({ map: brushed, roughness: 0.45, metalness: 0.2, envMapIntensity: 0.6 })
  const wire = std({ color: 0xd4d6da, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.2, emissive: 0x5a5146, emissiveIntensity: 0.3 })
  const inkMat = std({ color: 0x1b1513, roughness: 0.6 })
  const mesh = (geo, mat, parent = root) => {
    const m = new THREE.Mesh(geo, mat)
    parent.add(m)
    return m
  }

  // ---------- the cabinet: a front with openings for the glass and the flap ----------
  const { w: W, h: H, depth: D } = MACHINE
  const face = new THREE.Shape()
  const r = 0.07
  face.moveTo(-W / 2, 0.08)
  face.lineTo(-W / 2, H - r)
  face.quadraticCurveTo(-W / 2, H, -W / 2 + r, H)
  face.lineTo(W / 2 - r, H)
  face.quadraticCurveTo(W / 2, H, W / 2, H - r)
  face.lineTo(W / 2, 0.08)
  const cut = ({ x, y, w, h }, c = 0.03) => {
    const p = new THREE.Path()
    const [l, rr, b, t] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
    p.moveTo(l + c, b)
    p.lineTo(rr - c, b)
    p.quadraticCurveTo(rr, b, rr, b + c)
    p.lineTo(rr, t - c)
    p.quadraticCurveTo(rr, t, rr - c, t)
    p.lineTo(l + c, t)
    p.quadraticCurveTo(l, t, l, t - c)
    p.lineTo(l, b + c)
    p.quadraticCurveTo(l, b, l + c, b)
    face.holes.push(p)
  }
  cut(G)
  cut(F)
  cut(P)
  cut(MACHINE.sign)
  mesh(new THREE.ExtrudeGeometry(face, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -0.03), enamel)
  mesh(mergeGeometries([box(0.04, H - 0.1, D, -W / 2 + 0.02, H / 2, -D / 2), box(0.04, H - 0.1, D, W / 2 - 0.02, H / 2, -D / 2), box(W - 0.04, 0.04, D, 0, H - 0.03, -D / 2)]), enamelDark)
  mesh(box(W - 0.16, 0.09, D - 0.08, 0, 0.045, -D / 2), inkMat)
  mesh(box(P.w + 0.02, P.h + 0.02, 0.02, P.x, P.y, -0.035), inkMat)

  // a steel edge around the glass
  const ring = new THREE.Shape()
  const [rw, rh] = [G.w / 2 + 0.022, G.h / 2 + 0.022]
  ring.moveTo(-rw, -rh).lineTo(rw, -rh).lineTo(rw, rh).lineTo(-rw, rh).lineTo(-rw, -rh)
  const inner = new THREE.Path()
  inner.moveTo(-rw + 0.03, -rh + 0.03).lineTo(-rw + 0.03, rh - 0.03).lineTo(rw - 0.03, rh - 0.03).lineTo(rw - 0.03, -rh + 0.03).lineTo(-rw + 0.03, -rh + 0.03)
  ring.holes.push(inner)
  mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }).translate(G.x, G.y, 0.03), steel)

  // ---------- the sign ----------
  const signTex = canvasTexture(1980, 300, (ctx, w, h) => drawSign(ctx, w, h, name))
  signTex.anisotropy = 8
  document.fonts.load('900 40px Archivo').then(() => {
    drawSign(signTex.image.getContext('2d'), 1980, 300, name)
    signTex.needsUpdate = true
  }, () => {})
  const sign = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false })
  mesh(new THREE.PlaneGeometry(MACHINE.sign.w + 0.02, MACHINE.sign.h + 0.02).translate(MACHINE.sign.x, MACHINE.sign.y, -0.012), sign)

  // ---------- inside: each shelf is lit by its own tube, so they can come on one by one ----------
  const inW = G.w + 0.04
  const wallTex = canvasTexture(8, 256, (ctx, w, h) => {
    // brightest under the tube, falling off toward the shelf
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#fff6e2')
    g.addColorStop(0.35, '#ecdcbb')
    g.addColorStop(1, '#a88f68')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
  const coilGeo = coilGeometry()
  const rows = [0, 1, 2].map((row) => {
    const y = slotAt(row * 3).y
    const top = row === 0 ? G.y + G.h / 2 + 0.02 : y + MACHINE.row - 0.03
    const h = top - y
    const wall = new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false })
    const tube = new THREE.MeshBasicMaterial({ color: 0xfff4dc, toneMapped: false })
    const floor = new THREE.MeshBasicMaterial({ color: 0xb39c78, toneMapped: false })
    const edge = new THREE.MeshBasicMaterial({ color: 0xd9c8a4, toneMapped: false })
    mesh(new THREE.PlaneGeometry(inW, h).translate(G.x, y + h / 2, BACK), wall)
    for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(-BACK, h).rotateY(-s * Math.PI / 2).translate(G.x + (s * inW) / 2, y + h / 2, BACK / 2), wall)
    mesh(new THREE.PlaneGeometry(inW, LIP - BACK).rotateX(-Math.PI / 2).translate(G.x, y, (LIP + BACK) / 2), floor)
    mesh(box(inW, 0.03, 0.012, G.x, y - 0.015, LIP), edge)
    mesh(new THREE.CylinderGeometry(0.011, 0.011, inW - 0.08, 10).rotateZ(Math.PI / 2).translate(G.x, top - 0.02, LIP - 0.03), tube)
    const base = [wall, tube, floor, edge].map((m) => [m, m.color.clone()])
    return { base, snacks: [], k: 1 }
  })
  mesh(box(inW, 0.02, -BACK, G.x, G.y + G.h / 2 + 0.03, BACK / 2), enamelDark)
  // the drop behind the front, down to the flap
  const low = slotAt(6).y
  mesh(new THREE.PlaneGeometry(inW, low).translate(G.x, low / 2 - 0.03, LIP - 0.005), inkMat)

  // ---------- the coils and what stands on them ----------
  const lit = (row, m) => {
    rows[row].snacks.push(m)
    return m
  }
  const slots = CODES.map((code, i) => {
    const row = Math.floor(i / 3)
    const at = slotAt(i)
    const p = works.find((w) => w.code === code) || null
    const coil = mesh(coilGeo, wire)
    coil.position.set(at.x, at.y + 0.135, p ? REST - 0.05 : LIP - 0.02) // it stops behind the front snack
    coil.rotation.z = i * 0.7
    if (!p) return { i, code, p, coil, at }
    // a pack glows with its shelf's tube, on top of the light in the room
    const own = (o) => lit(row, std({ emissive: 0xffffff, emissiveIntensity: 0.42, ...o }))
    const mats = {
      print: (map, kind) => own({ map, emissiveMap: map, roughness: { bag: 0.3, can: 0.28, box: 0.55, bar: 0.6, tube: 0.35, gum: 0.5, pail: 0.55 }[kind], envMapIntensity: kind === 'box' || kind === 'bar' || kind === 'gum' || kind === 'pail' ? 0.35 : 0.8 }),
      paint: (color, roughness = 0.5) => own({ color, emissive: color, roughness }),
      metal: own({ color: 0xc4c8ce, emissive: 0x777777, metalness: 0.9, roughness: 0.3 }),
      metalBoth: own({ color: 0xa4a8ae, emissive: 0x555555, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }),
    }
    const snack = makeSnack(p, mats)
    snack.position.set(at.x, at.y, REST)
    root.add(snack)
    // the next one waits behind it
    const spare = snack.clone()
    spare.position.z = REST - 0.18
    root.add(spare)
    return { i, code, p, coil, snack, at, tall: snackOf(p).size[1], face: snackOf(p).kind === 'can' ? 0.24 : -0.16 } // face: how it's turned in your hand
  })

  // ---------- the flap ----------
  mesh(box(F.w + 0.04, F.h + 0.06, 0.02, F.x, F.y, -0.3), inkMat)
  const flap = new THREE.Group()
  flap.position.set(F.x, F.y + F.h / 2 - 0.01, -0.012)
  root.add(flap)
  mesh(box(F.w - 0.02, F.h - 0.02, 0.016, 0, -F.h / 2 + 0.01, 0), plate, flap)
  const pushTex = canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#2a2220'
    ctx.font = `600 ${h * 0.62}px Archivo, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Push', w / 2, h / 2)
  })
  mesh(new THREE.PlaneGeometry(0.4, 0.075).translate(0, -F.h / 2 + 0.01, 0.0095), new THREE.MeshBasicMaterial({ map: pushTex, transparent: true, opacity: 0.8 }), flap)

  // ---------- the glass: only what it reflects ----------
  const glassTex = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.translate(w * 0.2, 0)
    ctx.transform(1, 0, -0.45, 1, 0, 0)
    for (const [x, ww, a] of [[120, 120, 0.5], [262, 34, 0.35]]) {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(0.75, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, ww, h)
    }
  })
  const glass = mesh(new THREE.PlaneGeometry(G.w, G.h).translate(G.x, G.y, -0.005), new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }))
  glass.renderOrder = 2

  if (printed) {
    const put = (w, h, k, draw, mat, x, y, z) => {
      const tex = canvasTexture(w * k, h * k, draw)
      tex.anisotropy = 8
      document.fonts.load('700 40px Archivo').then(() => {
        draw(tex.image.getContext('2d'), w * k, h * k)
        tex.needsUpdate = true
      }, () => {})
      return mesh(new THREE.PlaneGeometry(w, h).translate(x, y, z), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, ...mat }))
    }
    put(G.w, G.h, 700, (ctx, w, h) => drawTags(ctx, w, h, works), { transparent: true, depthWrite: false }, G.x, G.y, LIP + 0.012)
    put(P.w, P.h, 1000, drawPad, {}, P.x, P.y, -0.02)
  }

  return {
    root,
    slots,
    flap,
    glass,
    sign,
    LIP,
    REST,
    /** How brightly a shelf's tube burns, 0 to 1. */
    light(row, k) {
      const R = rows[row]
      if (R.k === k) return false
      R.k = k
      const dim = 0.07 + 0.93 * k
      for (const [m, c] of R.base) m.color.copy(c).multiplyScalar(dim)
      for (const m of R.snacks) m.emissiveIntensity = 0.42 * k
      return true
    },
  }
}
