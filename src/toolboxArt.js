// The packaging in the Toolbox's vending machine, drawn in code: each project is a snack that hints at
// what it does, in the project's own colours. The machine wraps these around its 3D packs
// (toolboxMachine.js); the index and the flat shelf use the same fronts as pictures.

const DISPLAY = "Archivo, 'Helvetica Neue', Arial, sans-serif"

/** Condensed or wide Archivo: canvas has no font-stretch shorthand everywhere, so squeeze it by hand. */
function type(ctx, text, x, y, { size, weight = 800, color, maxW = Infinity, stretch = 1, align = 'left' }) {
  ctx.save()
  ctx.font = `${weight} ${size}px ${DISPLAY}`
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  const w = ctx.measureText(text).width * stretch
  const k = Math.min(1, maxW / w)
  ctx.translate(x, y)
  ctx.scale(stretch * k, 1)
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

const round = (ctx, x, y, w, h, r) => {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** One jelly piece: a silhouette with a soft lit top edge and a small highlight. */
function gummy(ctx, shape, x, y, s, turn, [body, dark, hi]) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.scale(s, s)
  const path = new Path2D(shape)
  ctx.fillStyle = dark
  ctx.translate(0, 0.07)
  ctx.fill(path)
  ctx.translate(0, -0.07)
  ctx.fillStyle = body
  ctx.fill(path)
  ctx.save()
  ctx.clip(path)
  ctx.fillStyle = hi
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.ellipse(-0.18, -0.34, 0.3, 0.1, -0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.restore()
}

// silhouettes in a box from -0.5 to 0.5
const PIECES = {
  pawn: 'M0-.5a.19.19 0 0 1 .12.34c.02.16.08.28.17.38h.05v.28h-.68v-.28h.05c.09-.1.15-.22.17-.38A.19.19 0 0 1 0-.5z',
  heart: 'M0 .46C-.3.22-.5.02-.5-.18a.26.26 0 0 1 .5-.1.26.26 0 0 1 .5.1c0 .2-.2.4-.5.64z',
  puzzle: 'M-.42-.3h.26a.15.15 0 1 1 .28 0h.3v.27a.15.15 0 1 0 0 .28v.25h-.84v-.25a.15.15 0 1 0 0-.28z',
  die: 'M-.32-.42h.64a.1.1 0 0 1 .1.1v.64a.1.1 0 0 1-.1.1h-.64a.1.1 0 0 1-.1-.1v-.64a.1.1 0 0 1 .1-.1z',
  star: 'M0-.48.14-.16l.35.03-.27.23.09.35L0 .27l-.31.18.09-.35-.27-.23.35-.03z',
}
const JELLY = {
  red: ['#e8402f', '#a82318', '#ffd0c4'],
  yellow: ['#f6bd2c', '#b98308', '#fff3c4'],
  green: ['#3fae6c', '#23774a', '#d3f5dc'],
  orange: ['#f0813a', '#b0531a', '#ffe0c4'],
  sky: ['#93a8ff', '#5b72d8', '#eef1ff'],
}

/** Game Finder: a bag of gummies shaped like game pieces, in its cobalt and cream. */
function gummies(ctx, w, h, p) {
  ctx.fillStyle = '#2346e8'
  ctx.fillRect(0, 0, w, h)
  // crimped ends
  for (const y of [0, h - 34]) {
    ctx.fillStyle = '#1731ad'
    ctx.fillRect(0, y, w, 34)
    ctx.fillStyle = '#4a68f2'
    for (let x = 4; x < w; x += 14) ctx.fillRect(x, y, 5, 34)
  }
  type(ctx, 'Game', 40, 158, { size: 128, weight: 900, color: '#fbfaf5', maxW: w - 80 })
  type(ctx, 'Finder', 40, 262, { size: 128, weight: 900, color: '#fbfaf5', maxW: w - 80 })
  // the window, with the jellies piled in it
  ctx.save()
  round(ctx, 40, 300, w - 80, 236, 28)
  ctx.fillStyle = '#e9e6da'
  ctx.fill()
  ctx.clip()
  const pile = [
    ['die', 88, 500, 112, 0.2, 'sky'], ['heart', 190, 516, 108, -0.3, 'red'], ['pawn', 300, 494, 124, 0.35, 'green'], ['puzzle', 408, 506, 116, -0.15, 'orange'],
    ['star', 132, 408, 116, 0.3, 'yellow'], ['pawn', 236, 402, 122, -0.35, 'red'], ['die', 338, 398, 104, -0.25, 'yellow'], ['heart', 430, 398, 104, 0.25, 'sky'],
  ]
  for (const [shape, x, y, s, turn, tone] of pile) {
    gummy(ctx, PIECES[shape], x, y, s, turn, JELLY[tone])
    if (shape !== 'die') continue
    ctx.fillStyle = JELLY[tone][1]
    for (const [a, b] of [[-0.2, -0.2], [0.2, 0.2], [0, 0]]) {
      ctx.beginPath()
      ctx.arc(x + (a * Math.cos(turn) - b * Math.sin(turn)) * s, y + (a * Math.sin(turn) + b * Math.cos(turn)) * s, s * 0.075, 0, 7)
      ctx.fill()
    }
  }
  ctx.restore()
  type(ctx, 'Daily game gummies', 40, 588, { size: 38, weight: 600, color: '#fbfaf5', maxW: w - 80 })
}

/** Lazy Dev: an energy drink. Wraps the whole can; its front is the middle. */
function can(ctx, w, h) {
  ctx.fillStyle = '#131316'
  ctx.fillRect(0, 0, w, h)
  // one prompt going out to every AI: a line from the name fanning into many, round the back
  const mid = w / 2
  ctx.strokeStyle = '#8b5cf6'
  ctx.lineWidth = 13
  ctx.lineCap = 'round'
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath()
    ctx.moveTo(mid, h - 6)
    ctx.bezierCurveTo(mid, h * 0.82, mid + i * 58, h * 0.84, mid + i * 58, h * 0.7)
    ctx.stroke()
    ctx.fillStyle = i ? '#8b5cf6' : '#fbfaf5'
    ctx.beginPath()
    ctx.arc(mid + i * 58, h * 0.69, 19, 0, 7)
    ctx.fill()
  }
  type(ctx, 'Lazy', mid, h * 0.29, { size: 168, weight: 900, color: '#ffffff', align: 'center', maxW: 360 })
  type(ctx, 'Dev', mid, h * 0.47, { size: 168, weight: 900, color: '#a78bfa', align: 'center', maxW: 400 })
  type(ctx, 'One prompt, every AI', mid, h * 0.57, { size: 40, weight: 600, color: '#e6e0fb', align: 'center', maxW: 310 })
}

/** A biscuit with a scalloped edge and a letter pressed into it, like a flashcard. */
function biscuit(ctx, x, y, w, h, turn, letter) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  const edge = (grow, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.rect(-w / 2, -h / 2 + grow, w, h)
    const n = 9
    const m = 11
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
      const px = -w / 2 + (w * i) / n
      ctx.moveTo(px + 14, (s * h) / 2 + grow)
      ctx.arc(px, (s * h) / 2 + grow, 14, 0, 7)
    }
    for (let i = 0; i <= m; i++) for (const s of [-1, 1]) {
      const py = -h / 2 + (h * i) / m + grow
      ctx.moveTo((s * w) / 2 + 14, py)
      ctx.arc((s * w) / 2, py, 14, 0, 7)
    }
    ctx.fill()
  }
  edge(9, '#a5662a')
  edge(0, '#e5ab62')
  ctx.strokeStyle = '#c98a41'
  ctx.lineWidth = 5
  ctx.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28)
  type(ctx, letter, 0, 46, { size: 132, weight: 800, color: '#8d5220', align: 'center' })
  ctx.restore()
}

/** Recallzy: a box of flashcard biscuits, the answer still under a sheet of blue study film. */
function biscuits(ctx, w, h) {
  ctx.fillStyle = '#f5f7fa'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#2347d6'
  ctx.fillRect(0, 0, w, h * 0.36)
  type(ctx, 'Recallzy', 36, 146, { size: 124, weight: 800, color: '#ffffff', maxW: w - 72 })
  type(ctx, 'Flashcard biscuits', 38, 202, { size: 42, weight: 600, color: '#ffe45c', maxW: w - 76 })
  biscuit(ctx, w * 0.33, h * 0.63, 176, 232, -0.16, 'Q')
  biscuit(ctx, w * 0.66, h * 0.66, 176, 232, 0.12, 'A')
  ctx.save()
  ctx.translate(w * 0.49, h * 0.36)
  ctx.rotate(-0.05)
  ctx.globalAlpha = 0.8
  ctx.fillStyle = '#6a87f8'
  ctx.fillRect(0, 34, w, h)
  ctx.restore()
}

/** Divido: the paper sleeve of a chocolate bar, its label torn off like a receipt. */
function chocolate(ctx, w, h) {
  ctx.fillStyle = '#b3d2c8'
  ctx.fillRect(0, 0, w, h)
  type(ctx, 'Divido', 34, 126, { size: 120, weight: 800, color: '#16201c', maxW: w - 68, stretch: 0.8 })
  // the receipt: who pays for which piece
  const x = 34
  const y = 160
  const rw = w - 68
  const rh = h - y - 92
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + rw, y)
  ctx.lineTo(x + rw, y + rh)
  const teeth = 16
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(x + rw - (rw * (i + 0.5)) / teeth, y + rh + 13)
    ctx.lineTo(x + rw - (rw * (i + 1)) / teeth, y + rh)
  }
  ctx.fill()
  const people = [['#cc2a1c', 'R'], ['#1f5fc0', 'D'], ['#117a48', 'S'], ['#a85208', 'B']]
  const row = rh / 4
  people.forEach(([color, name], i) => {
    const cy = y + row * (i + 0.5)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x + 44, cy, 25, 0, 7)
    ctx.fill()
    type(ctx, name, x + 44, cy + 12, { size: 34, weight: 700, color: '#ffffff', align: 'center' })
    type(ctx, '2 pieces', x + rw - 22, cy + 14, { size: 42, weight: 500, color: '#16201c', align: 'right' })
  })
  type(ctx, 'Chocolate, split evenly', w / 2, h - 32, { size: 38, weight: 600, color: '#16201c', align: 'center', maxW: w - 60 })
}

/** Vgrade: a tube of squeezy candy, its courses coming out as graded pills. Stands on its cap. */
function tube(ctx, w, h) {
  ctx.fillStyle = '#2f45ea'
  ctx.fillRect(0, 0, w, h)
  // one stripe per semester, in the colours that flood Vgrade's page
  const stripes = ['#5fe0a0', '#54d9ee', '#ffd12e']
  stripes.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, h * TUBE.crimp + i * 19, w, 20)
  })
  // the crimped end
  ctx.fillStyle = '#2132c0'
  ctx.fillRect(0, 0, w, h * TUBE.crimp)
  ctx.fillStyle = '#101a6e'
  for (let i = 1; i < 4; i++) ctx.fillRect(0, h * TUBE.crimp * (i / 4) - 2, w, 5)
  type(ctx, 'Vgrade', w / 2, 246, { size: 150, weight: 900, color: '#ffffff', align: 'center', maxW: w - 96 })
  type(ctx, 'Squeezy grade candy', w / 2, 326, { size: 42, weight: 600, color: '#ffd12e', align: 'center', maxW: w - 116 })
  const pills = [['A', '#ffd12e', '#14195c', 178, 424, -0.12], ['B+', '#d92b40', '#ffffff', 330, 480, 0.14], ['A-', '#ff9ccb', '#14195c', 192, 556, 0.1]]
  for (const [grade, fill, ink, x, y, turn] of pills) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    round(ctx, -78, -36, 156, 80, 40)
    ctx.fillStyle = '#101a6e'
    ctx.fill()
    round(ctx, -78, -42, 156, 80, 40)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    round(ctx, -72, -36, 144, 68, 34)
    ctx.fillStyle = fill
    ctx.fill()
    type(ctx, grade, 0, 18, { size: 60, weight: 800, color: ink, align: 'center' })
    ctx.restore()
  }
}

/**
 * Workly: a slim pack of stick gum, one stick per application. Five sticks poke out of the top, their
 * wrapper ends in Workly's status colours; the label lists what's in the pack.
 * sleeve: the printed sleeve's share of the height; sticks: [wrapper colour, how far it pokes out, as a share of the height].
 */
export const GUM = {
  sleeve: 0.83,
  sticks: [['#d8d8d4', 0.13], ['#d8d8d4', 0.1], ['#94948e', 0.16], ['#c8326a', 0.12], ['#23885c', 0.15]],
  pink: '#c8326a',
}

function gum(ctx, w, h) {
  ctx.fillStyle = GUM.pink
  ctx.fillRect(0, 0, w, h)
  // the torn-open top of the wrapper, with the zigzag Workly's sticks have on their ends
  ctx.fillStyle = '#8f1f49'
  ctx.fillRect(0, 0, w, 58)
  ctx.fillStyle = GUM.pink
  ctx.beginPath()
  ctx.moveTo(0, 58)
  const teeth = 14
  for (let i = 0; i <= teeth; i++) ctx.lineTo((w * i) / teeth, i % 2 ? 40 : 58)
  ctx.lineTo(w, 70)
  ctx.lineTo(0, 70)
  ctx.fill()
  type(ctx, 'Workly', w / 2, 212, { size: 132, weight: 900, color: '#ffffff', align: 'center', maxW: w - 80 })
  type(ctx, 'Internship gum', w / 2, 272, { size: 42, weight: 600, color: '#ffd9e6', align: 'center', maxW: w - 90 })
  // the label: what's in the pack, like a wrapper's ingredients
  const x = 44
  const y = 316
  const lw = w - 88
  const rows = [['#d8d8d4', 'Wishlist', '2'], ['#94948e', 'Submitted', '1'], ['#c8326a', 'Interviewing', '1'], ['#23885c', 'Offer', '1']]
  const rh = 66
  round(ctx, x, y, lw, 74 + rows.length * rh, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  type(ctx, 'In this pack', x + 26, y + 52, { size: 34, weight: 700, color: '#19191b', maxW: lw - 52 })
  rows.forEach(([color, name, n], i) => {
    const cy = y + 74 + rh * i + rh / 2
    ctx.fillStyle = 'rgba(25,25,27,.09)'
    ctx.fillRect(x + 22, cy - rh / 2, lw - 44, 2)
    round(ctx, x + 26, cy - 22, 16, 44, 4)
    ctx.fillStyle = color
    ctx.fill()
    type(ctx, name, x + 60, cy + 13, { size: 36, weight: 500, color: '#19191b', maxW: lw - 150 })
    type(ctx, n, x + lw - 26, cy + 13, { size: 38, weight: 700, color: '#19191b', align: 'right' })
  })
  type(ctx, 'One stick per application', w / 2, h - 34, { size: 34, weight: 600, color: '#ffffff', align: 'center', maxW: w - 60 })
}

/**
 * ML Study Room: a takeout pail of fortune cookies, because every model in it makes predictions.
 * body: the pail's share of the height, the rest is its wire handle; foot: the bottom's width as a share of the top's.
 */
export const PAIL = { body: 0.8, foot: 0.74, wire: '#8b8f96' }

function pail(ctx, w, h) {
  ctx.fillStyle = '#fbf3e1'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#1d5fd0'
  ctx.fillRect(0, 0, w, h * 0.47)
  type(ctx, 'ML', w / 2, 178, { size: 190, weight: 900, color: '#ffffff', align: 'center' })
  type(ctx, 'Fortune cookies', w / 2, 244, { size: 46, weight: 600, color: '#e4edfc', align: 'center', maxW: w - 130 })
  // the cookie, with its prediction sticking out
  ctx.save()
  ctx.translate(w / 2, 412)
  ctx.save()
  ctx.rotate(-0.06)
  ctx.fillStyle = '#d9c9a4'
  ctx.fillRect(-150, 48, 300, 74)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-150, 42, 300, 74)
  type(ctx, 'You will overfit', 0, 98, { size: 38, weight: 700, color: '#bf2436', align: 'center', maxW: 276 })
  ctx.restore()
  ctx.scale(112, 104)
  const cookie = new Path2D('M-1 .3C-1.05-.5-.5-.9 0-.9S1.05-.5 1 .3C.95.72.45.66.13.2Q0 .04-.13.2C-.45.66-.95.72-1 .3z')
  ctx.fillStyle = '#a5662a'
  ctx.translate(0, 0.07)
  ctx.fill(cookie)
  ctx.translate(0, -0.07)
  ctx.fillStyle = '#e5ab62'
  ctx.fill(cookie)
  // the fold, and the light on its shoulder
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#b87732'
  ctx.lineWidth = 0.06
  ctx.stroke(new Path2D('M0 .1C-.04-.15-.16-.36-.36-.5'))
  ctx.strokeStyle = '#f7d7a3'
  ctx.lineWidth = 0.09
  ctx.stroke(new Path2D('M.3-.68C.55-.6.74-.4.82-.14'))
  ctx.restore()
}

/** A tube's proportions: its cap as a share of the height, its foot as a share of the width, the crimp as a share of the print. */
export const TUBE = { cap: 0.14, foot: 0.72, crimp: 0.09, color: '#fb6546' }

/** A plain pack for a project that hasn't been given a snack of its own yet. */
function plain(ctx, w, h, p) {
  ctx.fillStyle = '#efe6d2'
  ctx.fillRect(0, 0, w, h)
  type(ctx, p.title, w / 2, h / 2, { size: 120, color: '#231a14', align: 'center', maxW: w - 60 })
}

/** kind: its shape in the machine; art: its printed front (w by h); size: metres. */
export const SNACKS = {
  gaming_devv: { kind: 'bag', art: gummies, w: 512, h: 640, size: [0.3, 0.37, 0.09], side: '#1731ad' },
  lazy_devv: { kind: 'can', art: can, w: 1280, h: 960, size: [0.158, 0.372, 0.158], side: '#131316' },
  recallzy: { kind: 'box', art: biscuits, w: 512, h: 640, size: [0.288, 0.36, 0.08], side: '#1c3ab4' },
  divido: { kind: 'bar', art: chocolate, w: 512, h: 640, size: [0.225, 0.36, 0.034], side: '#8fb5a9' },
  v_grade: { kind: 'tube', art: tube, w: 512, h: 700, size: [0.23, 0.372, 0.13], side: '#2f45ea' },
  workly: { kind: 'gum', art: gum, w: 512, h: 736, size: [0.2, 0.36, 0.05], side: '#a8285a' },
  ml: { kind: 'pail', art: pail, w: 512, h: 576, size: [0.27, 0.37, 0.17], side: '#fbf3e1' },
}
export const snackOf = (p) => SNACKS[p.slug] || { kind: 'box', art: plain, w: 512, h: 640, size: [0.28, 0.35, 0.08], side: '#cdbf9f' }

/** The snack seen from the front, as a flat picture filling the canvas's height. */
export function drawSnack(canvas, p) {
  const s = snackOf(p)
  const h = canvas.height
  const w = Math.round(h * (s.size[0] / s.size[1]))
  canvas.width = w
  const ctx = canvas.getContext('2d')
  const art = document.createElement('canvas')
  art.width = s.w
  art.height = s.h
  s.art(art.getContext('2d'), s.w, s.h, p)
  if (s.kind === 'can') {
    const lid = h * 0.05
    ctx.fillStyle = '#c4c8ce'
    round(ctx, w * 0.09, 0, w * 0.82, h, h * 0.03)
    ctx.fill()
    round(ctx, 0, lid, w, h - lid * 2, h * 0.045)
    ctx.clip()
    // half the wrap faces you
    ctx.drawImage(art, s.w * 0.33, 0, s.w * 0.34, s.h, 0, lid, w, h - lid * 2)
    const g = ctx.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, 'rgba(0,0,0,.45)')
    g.addColorStop(0.22, 'rgba(255,255,255,.16)')
    g.addColorStop(0.5, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,.5)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else if (s.kind === 'bar') {
    const top = h * 0.2
    ctx.fillStyle = '#4b2a1a'
    ctx.fillRect(w * 0.04, 0, w * 0.92, top + 4)
    ctx.fillStyle = '#6b3f28'
    for (let i = 0; i < 4; i++) ctx.fillRect(w * (0.065 + i * 0.226), h * 0.02, w * 0.19, top - h * 0.03)
    ctx.drawImage(art, 0, top, w, h - top)
  } else if (s.kind === 'tube') {
    const wall = h * (1 - TUBE.cap)
    ctx.fillStyle = TUBE.color
    round(ctx, w * 0.27, wall - h * 0.02, w * 0.46, h * TUBE.cap + h * 0.02, h * 0.015)
    ctx.fill()
    const foot = (w * (1 - TUBE.foot)) / 2
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(w, 0)
    ctx.lineTo(w - foot, wall * 0.94)
    ctx.quadraticCurveTo(w - foot, wall, w * 0.7, wall)
    ctx.lineTo(w * 0.3, wall)
    ctx.quadraticCurveTo(foot, wall, foot, wall * 0.94)
    ctx.clip()
    ctx.drawImage(art, 0, 0, w, wall)
  } else if (s.kind === 'gum') {
    // the sticks poking out of the top, then the sleeve
    const top = h * (1 - GUM.sleeve)
    const pitch = (w * 0.9) / GUM.sticks.length
    GUM.sticks.forEach(([color, out], i) => {
      const sx = w * 0.05 + pitch * i + pitch * 0.08
      const sw = pitch * 0.84
      const sy = top - out * h
      ctx.fillStyle = '#f4f1ea'
      round(ctx, sx, sy, sw, top - sy + 4, sw * 0.12)
      ctx.fill()
      ctx.fillStyle = color
      round(ctx, sx, sy, sw, (top - sy) * 0.42, sw * 0.12)
      ctx.fill()
    })
    ctx.drawImage(art, 0, top, w, h - top)
  } else if (s.kind === 'pail') {
    const top = h * (1 - PAIL.body)
    ctx.strokeStyle = PAIL.wire
    ctx.lineWidth = h * 0.014
    ctx.beginPath()
    ctx.ellipse(w / 2, top + h * 0.05, w * 0.42, top + h * 0.035, 0, Math.PI, Math.PI * 2)
    ctx.stroke()
    const foot = (w * (1 - PAIL.foot)) / 2
    ctx.beginPath()
    ctx.moveTo(0, top)
    ctx.lineTo(w, top)
    ctx.lineTo(w - foot, h)
    ctx.lineTo(foot, h)
    ctx.clip()
    ctx.drawImage(art, 0, top, w, h - top)
  } else ctx.drawImage(art, 0, 0, w, h)
}
