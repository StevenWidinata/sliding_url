// The Arena's artwork, drawn in code: Game Finder's pixel folders and stickers, a few new ones, the
// hand-written word, and where everything sits on the screen. The 3D sky (arenaSky.js) builds its
// objects from these, the page falls back to them flat, and the monitor in the foyer paints a still.

export const C = {
  k: '#0d1238', w: '#ffffff', c: '#f4f1e6', b: '#2346e8', B: '#1731ad', l: '#a9bbff', e: '#d9d4c2',
  r: '#e8402a', R: '#a82a1a', p: '#f7b9ae', y: '#f6bd2c', Y: '#c48412', L: '#ffe48a',
  o: '#e8963c', O: '#b4661d', g: '#2f9e5b', G: '#1b6b3c', s: '#b9b4a4', S: '#79756a',
}

/** One colour per competition, in order. */
export const TONES = [
  { front: '#f6bd2c', back: '#c48412', hi: '#ffe48a', dot: '#dfa21a', ink: '#0d1238' },
  { front: '#e8402a', back: '#a82a1a', hi: '#ff9a86', dot: '#cf3320', ink: '#ffffff' },
  { front: '#2f9e5b', back: '#1b6b3c', hi: '#8fdcae', dot: '#26874c', ink: '#ffffff' },
  { front: '#f4f1e6', back: '#b9b4a4', hi: '#ffffff', dot: '#d9d4c2', ink: '#0d1238' },
]
export const toneOf = (i) => TONES[i % TONES.length]

// ---------- pixel grids: rows of colours, null where there's nothing ----------
function grid(w, h) {
  const px = Array.from({ length: h }, () => Array(w).fill(null))
  const g = {
    w, h, px,
    r(x, y, cw, ch, color) {
      for (let j = y; j < y + ch; j++) for (let i = x; i < x + cw; i++) if (px[j] && i >= 0 && i < w) px[j][i] = color
      return g
    },
    disc(cx, cy, rad, color) {
      for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (i * i + j * j <= rad * rad + rad * 0.4) g.r(cx + i, cy + j, 1, 1, color)
      return g
    },
  }
  return g
}

const MAPS = {
  trophy: [
    '..kkkkkkkkkkkk..', 'kkkyLyyyyyyyYkkk', 'k.kyLyyyyyyyYk.k', 'k.kyLyyyyyyyYk.k', '.kkyLyyyyyyyYkk.', '...kyLyyyyyYk...', '....kyyyyyYk....',
    '.....kkyYkk.....', '......kyYk......', '....kkkyYkkk....', '....krrrrrrk....', '....krRRRRRk....', '....kkkkkkkk....',
  ],
  rocket: [
    '......k......', '.....krk.....', '....krrRk....', '...krrrRRk...', '...kccccek...', '...kcbbcek...', '...kcblcek...', '...kccccek...',
    '..kkccccekk..', '.krkccccekRk.', 'krrkccccekRRk', 'krrkkkkkkkRRk', 'kkk.kyyyk.kkk', '....kyLyk....', '.....kyk.....', '......k......',
  ],
  satellite: [
    'kkkkkkk.........kkkkkkk', 'klwklwk..kkkkk..klwklwk', 'kllkllk.kccccek.kllkllk', 'kkkkkkkkkcyycekkkkkkkkk', 'klwklwk.kcyycek.klwklwk',
    'kllkllk.kccccek.kllkllk', 'kkkkkkk..kkkkk..kkkkkkk',
  ],
  ufo: [
    '.......kkkkk.......', '.....kkllwllkk.....', '.....kllwlllwk.....', '....kllgkgkglllk...', '..kkkkkkkkkkkkkkk..', '.kpppppppppppppprk.',
    'krrrrrrrrrrrrrrrrRk', 'krryyrrryyrrryyrRRk', '.kRRRRRRRRRRRRRRRk.', '..kkkkkkkkkkkkkkk..',
  ],
  gamepad: [
    '...kkkk........kkkk...', '..krrrrkkkkkkkkrrrrk..', '.krrrrrrrrrrrrrrrrrrk.', '.krrwrrrrrrrrrrrLrrrk.', 'krrrwrrrrkrrkrrrrrrrrk', 'krwwwwwrrrrrrrrLrrLrrk',
    'krrrwrrrrrrrrrrrrrrrRk', 'krrrwrrrrrrrrrrrLrrRRk', 'krrrrrrkkkkkkkkrrrrRRk', 'krrrrrk........krrRRRk', '.krrrk..........kRRRk.', '..kkk............kkk..',
  ],
  cursor: [
    'k...........', 'kk..........', 'kwk.........', 'kwwk........', 'kwwwk.......', 'kwwwwk......', 'kwwwwwk.....', 'kwwwwwwk....', 'kwwwwwwwk...',
    'kwwwwwwwwk..', 'kwwwwwkkkkk.', 'kwwkwwk.....', 'kwk.kwwk....', 'kk..kwwk....', 'k....kwwk...', '.....kwwk...', '......kk....',
  ],
  crown: [
    '.......kk.......', '......kyyk......', '.k....kyyk....k.', 'kyk..kyyyyk..kyk', 'kyyk.kyyyyk.kyyk', 'kyLykyyLyyykyyyk', 'kyLyyyyLyyyyyyYk',
    'kyLyyyyyyyyyyyYk', 'kyyyyyyyyyyyyyYk', 'kyryyybyyyryyyYk', 'kYYYYYYYYYYYYYYk', 'kkkkkkkkkkkkkkkk',
  ],
  flowers: [
    '....r.........r.....', '...rLr.......rLr....', '....r....r....r.....', '....g...rLr...g.....', '.g..g....r....g..g..', '.gg.gg...g...gg.gG..',
    '..gGgg.g.g.g.gGgG...', '..gGGggg.g.gggGGG...', 'G..gGgGggGgGgGGg..gG', '.GggGGGgGGGgGGGGgGG.', '..GGGGGGGGGGGGGGGG..',
  ],
  flag: ['kk..........', 'krkkkkkkkkk.', 'krrrrrrrrrRk', 'krrrwwwrrRRk', 'krrrrwrrrRk.', 'krrrrwrrrRRk', 'krrrrrrrrrRk', 'kkkkkkkkkkk.', 'kk..........', 'kk..........', 'kk..........', 'kk..........', 'kk..........'],
  cat1: [
    '................k...k.', '.kk............kok.kok', 'kook...........kookook', 'kok............kooooook', 'kok...........kookookok', 'kook..........kooooppok',
    '.kookkkkkkkkkkkooowwok.', '..kooOooOooOoooooowwk..', '...koOooOooOoooooook...', '...kooooooooooooowwk...', '...koowwwwwoooooowwk...',
    '...kookkkkkkkkkookkk...', '...kok.kok..kok.kok....', '...kwk.kwk..kwk.kwk....', '...kkk.kkk..kkk.kkk....',
  ],
  dog1: [
    '................kkkk..', '..............kkwwwwk.', '.k............kkwwkwkk', 'kwk..........kkkwwwwwwk', 'kwk..........kkkwwwwwkk', '.kwk.........kkkwwrrwk.',
    '..kwkkkkkkkkkkkwwwkkk..', '...kwwwkkkwwwwwrrrk....', '...kwwkkkkwwwwwwwwk....', '...kwwwkkwwwwkkwwwk....', '...kwwwwwwwwwkkwwwk....',
    '...kwwkkkkkkkkwwkk.....', '...kwk.kwk.kwk.kwk.....', '...kwk.kwk.kwk.kwk.....', '...kkk.kkk.kkk.kkk.....',
  ],
}
MAPS.cat2 = [...MAPS.cat1.slice(0, 12), '....kokkok..kokkok....', '....kwkkwk..kwkkwk....', '....kkkkkk..kkkkkk....']
MAPS.dog2 = [...MAPS.dog1.slice(0, 12), '....kwkkwk.kwkkwk.....', '....kwkkwk.kwkkwk.....', '....kkkkkk.kkkkkk.....']

const DRAWN = {
  coin() {
    const g = grid(25, 25).disc(12, 12, 12, C.k).disc(12, 12, 11, C.Y).disc(12, 11, 10, C.y).disc(12, 12, 8, C.Y).disc(12, 12, 7, C.y)
    g.r(6, 4, 4, 1, C.L).r(4, 6, 1, 4, C.L).r(5, 5, 1, 1, C.L)
    for (let i = 0; i < 5; i++) g.r(10 + i, 8 + i, 1, 9 - 2 * i, C.k)
    return g
  },
}

const made = new Map()
/** A sprite as a grid of colours: { w, h, px[row][col] }. */
export function sprite(name) {
  if (!made.has(name)) {
    const rows = MAPS[name]
    let g
    if (rows) {
      g = grid(Math.max(...rows.map((r) => r.length)), rows.length)
      rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && g.r(x, y, 1, 1, C[c])))
    } else g = DRAWN[name]()
    made.set(name, g)
  }
  return made.get(name)
}

export const FOLDER = { w: 36, h: 30, front: 19 }
export const folderBack = (t) => grid(36, 30).r(0, 0, 14, 5, C.k).r(1, 1, 12, 4, t.back).r(0, 4, 36, 26, C.k).r(1, 5, 34, 24, t.back).r(1, 4, 12, 1, t.back)
export function folderFront(t) {
  const g = grid(36, 19).r(0, 0, 36, 19, C.k).r(1, 1, 34, 17, t.front).r(1, 1, 34, 1, t.hi)
  for (let j = 3; j < 18; j += 2) for (let i = 1; i < 35; i++) if ((i + (j >> 1)) % 2 === 0) g.r(i, j, 1, 1, t.dot)
  return g
}

/** Paint a grid onto a 2D canvas at x, y with s-sized pixels. */
export function paint(ctx, g, x, y, s) {
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) {
      if (!g.px[j][i]) continue
      ctx.fillStyle = g.px[j][i]
      ctx.fillRect(x + i * s, y + j * s, s + 0.4, s + 0.4)
    }
  }
}

/** A whole folder, flat, with a picture sticking out: for the page without WebGL, and the monitor. */
export function paintFolder(ctx, tone, x, y, s, img) {
  paint(ctx, folderBack(tone), x, y, s)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x + 3 * s, y + 4 * s, 30 * s, 20 * s)
  if (img?.naturalWidth) ctx.drawImage(img, x + 4 * s, y + 5 * s, 28 * s, 17.5 * s)
  paint(ctx, folderFront(tone), x, y + 11 * s, s)
}

// ---------- the word, hand-written ----------
// Each stroke is a start point and cubic curves, in units where a small letter is about 100 tall.
const LETTERS = {
  a: { w: 78, strokes: [[65, 16, 37, -16, -1, 8, 0, 52, 1, 102, 45, 108, 68, 62], [69, 0, 66, 36, 66, 76, 78, 98]] },
  r: { w: 56, strokes: [[2, 2, 6, 36, 5, 68, 3, 98], [5, 44, 10, 8, 34, -8, 56, 10]] },
  e: { w: 76, strokes: [[4, 52, 34, 52, 68, 44, 70, 28, 70, 2, 44, -8, 26, 4, -2, 20, -6, 62, 10, 84, 26, 106, 58, 102, 76, 78]] },
  n: { w: 74, strokes: [[2, 2, 6, 36, 6, 68, 4, 98], [6, 44, 16, 6, 58, -14, 64, 28, 67, 52, 60, 78, 74, 98]] },
}
const GAPS = [36, 28, 36, 38]
export const WORD = { stroke: 23, w: 0, h: 104, strokes: [] }
{
  let x = 0
  ;[...'arena'].forEach((ch, i) => {
    const l = LETTERS[ch]
    for (const s of l.strokes) WORD.strokes.push(s.map((v, k) => (k % 2 ? v : v + x)))
    x += l.w + (GAPS[i] ?? 0)
  })
  WORD.w = x
}
/** A stroke as an SVG path (word units, from the word's top left). */
export const strokePath = (s) => `M${s[0]} ${s[1]}${Array.from({ length: (s.length - 2) / 6 }, (_, i) => `C${s.slice(2 + i * 6, 8 + i * 6).join(' ')}`).join('')}`

// ---------- where things go ----------
/** Everything's place on a w×h screen, in CSS pixels from the top left. */
export function layout(w, h, n) {
  const phone = w <= 720
  const short = phone && h < 780 // a small phone, or one with the browser's bars showing
  const bar = 64
  const rim = Math.round(short && h < 600 ? 44 : short ? 60 : phone ? 92 : Math.min(128, h * 0.14)) // the planet's height at the middle
  const wordW = phone ? Math.min(w * 0.8, h * 0.42) : Math.min(760, w * 0.62, h * 0.82)
  const s = wordW / WORD.w
  const wordH = (WORD.h + WORD.stroke) * s
  const wordY = bar + (short ? 16 : phone ? 28 : h * 0.035) + wordH / 2
  const text = wordY + wordH / 2 + (short ? 16 : phone ? 28 : h * 0.045)
  const top = text + (short && h < 600 ? 38 : short ? 92 : phone ? 128 : 88)
  const bottom = h - rim - 60 // room for the names under the folders
  const room = Math.max(90, bottom - top)
  // a folder needs 180 px of width for its name; four that don't fit in a row stand two by two, not three and one
  const most = phone ? 2 : Math.max(3, Math.floor((w * 0.8) / 180))
  const cols = n === 4 && most === 3 ? 2 : Math.min(n, most)
  const rows = Math.ceil(n / cols)
  const label = 56
  const px = Math.max(2, Math.min(phone ? (w * 0.36) / 36 : Math.min(5.6, (w * 0.8 * 0.8) / cols / 36), ((room / rows - (rows > 1 ? label : 0)) * (short ? 0.76 : phone ? 0.86 : 0.7)) / 30))
  const gapX = phone ? w * 0.46 : Math.min((w * 0.8) / cols, 36 * px * 1.75)
  const gapY = room / rows
  const lift = rows > 1 ? label / 2 : Math.min(28, (room - 30 * px) / 2) // keeps the names above the cat and the dog
  const folders = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, n - row * cols)
    return { x: w / 2 + ((i % cols) - (inRow - 1) / 2) * gapX, y: top + gapY * (row + 0.5) - lift }
  })
  const R = Math.max(900, w * 0.95)
  // the bands a phone keeps free of folders and names: under the text (when it's tall enough), and over the planet
  const bands = { above: short ? null : text + 110, below: h - rim - 34 }
  return { phone, bar, rim, R, word: { x: w / 2, y: wordY, w: wordW, h: wordH, s }, text, folders, px, bands }
}

/** A flat still of the Arena, for the monitor in the foyer. */
export function drawStill(ctx, w, h, { names, images }) {
  const k = w / 1440
  const W = 1440
  const H = h / k
  const L = layout(W, H, names.length)
  ctx.save()
  ctx.scale(k, k)
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#111c78')
  sky.addColorStop(0.55, '#2342de')
  sky.addColorStop(1, '#4f74ff')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#c9d4ff'
  for (let i = 0; i < 90; i++) ctx.fillRect((i * 397) % W, (i * 263) % (H * 0.8), i % 5 ? 3 : 6, i % 5 ? 3 : 6)
  ctx.fillStyle = '#e9e6da'
  ctx.beginPath()
  ctx.arc(W / 2, H - L.rim + L.R, L.R, 0, Math.PI * 2)
  ctx.fill()
  const rimY = (x) => H - L.rim + L.R - Math.sqrt(L.R ** 2 - (x - W / 2) ** 2)
  for (const [name, x, s] of [['flowers', 210, 4], ['cat1', 520, 3.4], ['dog1', 800, 3.4], ['flowers', 1130, 4]]) {
    const g = sprite(name)
    paint(ctx, g, x, rimY(x + (g.w * s) / 2) - g.h * s + 6, s)
  }
  ctx.save()
  ctx.translate(L.word.x - L.word.w / 2, L.word.y - (WORD.h / 2) * L.word.s)
  ctx.scale(L.word.s, L.word.s)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = C.c
  ctx.lineWidth = WORD.stroke
  for (const s of WORD.strokes) ctx.stroke(new Path2D(strokePath(s)))
  ctx.restore()
  ctx.strokeStyle = C.y
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.ellipse(L.word.x, L.word.y + 6, L.word.w * 0.62, 62, -0.1, 0.06, Math.PI - 0.05)
  ctx.stroke()
  ctx.textAlign = 'center'
  names.forEach((name, i) => {
    const f = L.folders[i]
    paintFolder(ctx, toneOf(i), f.x - 18 * L.px, f.y - 15 * L.px, L.px, images[i])
    ctx.fillStyle = C.c
    ctx.font = "400 30px 'Jersey 15', monospace"
    ctx.fillText(name, f.x, f.y + 15 * L.px + 36)
  })
  for (const [name, x, y, s] of [['trophy', 130, 190, 5], ['ufo', 1190, 170, 5], ['gamepad', 1230, 560, 4], ['satellite', 90, 520, 4]]) paint(ctx, sprite(name), x, y, s)
  ctx.restore()
}
