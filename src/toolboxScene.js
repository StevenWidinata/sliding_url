// The Toolbox in 3D: you stand in front of the vending machine. Buying turns a coil until the snack
// tips off its shelf and drops, the flap swings, and the snack comes up to you, turning once.
// The page lays its real buttons over the slots and the control panel (see toolbox.js).
import * as THREE from 'three'
import { buildMachine, haloGeometry, standAt, MACHINE, PLINTH, PROUD, TOOLBOX_HOLE } from './toolboxMachine.js'
import { matte, roomEnvironment } from './pbr.js'
import { canvasTexture } from './materials.js'

const FOV = 30
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = THREE.MathUtils.lerp

// the sale, in seconds from the last key
const PUSH = 0.85 // the coil has pushed the snack over the edge
const LAND = 1.25 // it hits the bottom
const RISE = 1.6 // it leaves the flap
const HELD = 2.45 // it's in front of you
const HERO_Z = 1.7
const BIN_Y = 0.2

/**
 * @param host the element the canvas fills
 * @param onPlace called with where the slots and the panel are on screen: (slots, panel)
 * @returns null when WebGL isn't available
 */
export function createToolboxScene({ host, works, name, reducedMotion, lowPower, sound, onPlace }) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  const canvas = renderer.domElement
  canvas.className = 'toolbox__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  host.prepend(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2))
  renderer.setClearColor(0x0d1b2a)

  let dirty = true // something changed: draw again
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40)
  const machine = buildMachine({ works, name, env: roomEnvironment(renderer) })
  scene.add(machine.root)
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x54382a, 1.1))
  const key = new THREE.DirectionalLight(0xfff1dc, 1.9)
  key.position.set(-1.6, 3.2, 4)
  scene.add(key)

  // ---------- the bay of the museum it stands in, as it is in the foyer (see foyer.js) ----------
  const put = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    scene.add(m)
    return m
  }
  const wallZ = -PROUD
  const tiled = (url, srgb) => {
    const t = new THREE.TextureLoader().load(url, () => (dirty = true))
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(0.32, 0.32)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const wall = new THREE.Shape([[-6, 0], [6, 0], [6, 5], [-6, 5]].map(([x, y]) => new THREE.Vector2(x, y)))
  const hw = TOOLBOX_HOLE.w / 2
  wall.holes.push(new THREE.Path([[-hw, 0.01], [-hw, TOOLBOX_HOLE.h], [hw, TOOLBOX_HOLE.h], [hw, 0.01]].map(([x, y]) => new THREE.Vector2(x, y))))
  put(new THREE.ShapeGeometry(wall), matte({ map: tiled('/models/wall.webp', true), normalMap: tiled('/models/wall-normal.webp'), color: 0x174068 }), 0, -PLINTH, wallZ)
  // the machine's own light on the plaster around it
  const halo = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: canvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w / 2)
      g.addColorStop(0, 'rgb(48,34,28)')
      g.addColorStop(1, 'rgb(0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }),
  })
  put(haloGeometry(4.6, 5.2, 1.3), halo, 0, 0, wallZ + 0.004)
  const marble = matte({ color: 0x958b8e }, 0.75)
  for (const x of [-1.7, 1.85]) for (const [w, h, d, y] of [[0.42, 5, 0.09, 3], [0.56, 0.5, 0.15, 0.25]]) put(new THREE.BoxGeometry(w, h, d), marble, x, y - PLINTH, wallZ + d / 2)
  put(new THREE.BoxGeometry(MACHINE.w + 0.24, PLINTH, PROUD + 0.12), marble, 0, -PLINTH / 2, wallZ + (PROUD + 0.12) / 2)
  put(new THREE.PlaneGeometry(12, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b1018 }), 0, -PLINTH, wallZ + 3)

  // the room steps back while you look at what you bought
  const dimMat = new THREE.MeshBasicMaterial({ color: 0x060b12, transparent: true, opacity: 0, depthWrite: false })
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), dimMat)
  dim.position.z = 0.6
  dim.renderOrder = 3
  dim.visible = false
  scene.add(dim)

  // ---------- where you stand ----------
  let W = 1
  let H = 1
  let portrait = false
  let dist = 5
  const stand = { x: 0, y: 1.24 }
  let aside = 0 // how far the view steps aside for the page, in metres
  function resize() {
    W = host.clientWidth || innerWidth // it's measured before it's shown, too (prepare)
    H = host.clientHeight || innerHeight
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    const s = standAt(W, H)
    portrait = s.portrait
    dist = s.tall / (2 * TAN)
    stand.x = s.x
    stand.y = s.y
    aside = portrait ? 0 : s.tall * camera.aspect * 0.235
  }

  // ---------- state ----------
  const peek = { x: 0, y: 0, toX: 0, toY: 0 }
  let age = 0
  let open = 0 // 0 = at the machine, 1 = looking at a snack beside its page
  let openTo = 0
  let sale = null // { slot, t, from, done, thud, back }
  let hover = -1
  const lift = machine.slots.map(() => 0)
  const turn = machine.slots.map((s) => s.coil.rotation.z)
  let flapV = 0
  let flapA = 0

  const heroPos = new THREE.Vector3()
  const held = () => (portrait ? 1 : 1.9) // how much bigger it is in your hand
  const v = new THREE.Vector3()

  /** Put the sold snack where it is `t` seconds into the sale. */
  function poseSale(t) {
    const { slot } = sale
    const s = slot.snack
    const at = slot.at
    s.scale.setScalar(1)
    if (t < LAND) {
      const push = smooth(0, PUSH, t)
      const tip = clamp01((t - PUSH * 0.86) / 0.3)
      const fall = clamp01((t - PUSH) / (LAND - PUSH)) ** 2
      s.position.set(at.x, lerp(at.y, BIN_Y, fall), lerp(machine.REST, -0.075, push))
      s.rotation.set(tip * 0.5 + fall * 1.1, 0, fall * 0.25)
      if (t < PUSH) slot.coil.rotation.z = turn[slot.i] + push * Math.PI * 2
      return
    }
    // through the flap and up to you, turning once
    const u = smooth(RISE, HELD, t)
    v.set(at.x, BIN_Y, -0.075)
    const hop = clamp01((t - LAND) / 0.25)
    s.position.lerpVectors(v, heroPos, u)
    s.position.y += Math.sin(hop * Math.PI) * 0.03 * (1 - u)
    s.position.z += Math.sin(u * Math.PI) * 0.25
    s.rotation.set(lerp(1.6, 0, u) + peek.y * 0.18 * u, u * Math.PI * 2 + (peek.x * 0.4 + slot.face) * u, lerp(0.25, 0, u))
    s.scale.setScalar(lerp(1, held(), u))
  }

  function step(dt) {
    let moving = false
    age += dt
    // the tubes come on shelf by shelf, each with a stutter
    for (let r = 0; r < 3; r++) {
      const a = age - 0.25 - r * 0.22
      const k = reducedMotion || a > 0.34 ? 1 : a < 0 ? 0 : a < 0.06 ? 0.7 : a < 0.14 ? 0.1 : a < 0.2 ? 0.85 : a < 0.26 ? 0.3 : 1
      if (machine.light(r, k)) dirty = true
    }
    if (age < 1.2) moving = true
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 5)
    for (const [k, to] of [['x', peek.toX], ['y', peek.toY]]) {
      if (Math.abs(to - peek[k]) < 0.0008) continue
      peek[k] += (to - peek[k]) * ease
      moving = true
    }
    if (Math.abs(openTo - open) > 0.0008) {
      open += (openTo - open) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6))
      moving = true
    } else open = openTo

    // the slot you point at: its snack leans out and its coil gives a little
    machine.slots.forEach((s, i) => {
      const to = i === hover && !(sale && sale.slot === s) ? 1 : 0
      if (Math.abs(to - lift[i]) > 0.002) {
        lift[i] += (to - lift[i]) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 12))
        moving = true
      } else lift[i] = to
      if (sale && sale.slot === s) return
      s.coil.rotation.z = turn[i] + lift[i] * 0.5
      if (!s.snack) return
      s.snack.position.set(s.at.x, s.at.y, machine.REST + lift[i] * 0.035)
      s.snack.rotation.set(0, lift[i] * -0.22, 0)
      s.snack.scale.setScalar(1 + lift[i] * 0.05)
    })

    // the camera first: the snack is held in front of it
    const x = stand.x + open * aside + peek.x * 0.16 * (1 - open * 0.6)
    camera.position.set(x, stand.y + peek.y * 0.08, dist)
    camera.lookAt(stand.x + open * aside, stand.y, 0)
    camera.updateMatrixWorld()
    const near = (dist - HERO_Z) / dist
    heroPos.set(stand.x + aside - aside * near, portrait ? 1.75 : stand.y - ((sale?.slot.tall || 0.36) * held()) / 2, HERO_Z)

    if (sale) {
      moving = true
      if (sale.back) {
        // back through the glass to its coil
        sale.t += dt
        const u = reducedMotion ? 1 : smooth(0, 0.5, sale.t)
        const s = sale.slot.snack
        v.set(sale.slot.at.x, sale.slot.at.y, machine.REST)
        s.position.lerpVectors(sale.from.pos, v, u)
        s.quaternion.slerpQuaternions(sale.from.quat, still, u)
        s.scale.setScalar(lerp(sale.from.scale, 1, u))
        if (u >= 1) sale = null
      } else {
        const was = sale.t
        sale.t = reducedMotion ? HELD : Math.min(HELD, sale.t + dt)
        poseSale(sale.t)
        if (was < LAND && sale.t >= LAND && !reducedMotion) sound('thud')
        if (was < RISE && sale.t >= RISE) flapV = 9
        // the page starts opening while the snack is still on its way up
        if (sale.t >= RISE + 0.35 && sale.done) {
          const { done } = sale
          sale.done = null
          openTo = 1
          done()
        }
        if (sale.t >= HELD && was >= HELD && open === 1 && Math.abs(peek.toX - peek.x) < 0.001) moving = false
      }
    }
    // the flap swings on its hinge
    if (Math.abs(flapV) > 0.01 || Math.abs(flapA) > 0.001) {
      flapV += (-flapA * 90 - flapV * 5) * dt
      flapA = reducedMotion ? 0 : Math.max(-0.15, flapA + flapV * dt)
      machine.flap.rotation.x = -flapA
      moving = true
    }
    const shade = open * (portrait ? 0.8 : 0.55)
    dim.visible = shade > 0.01
    dimMat.opacity = shade
    return moving
  }
  const still = new THREE.Quaternion()

  /** A rectangle in the machine's plane, as CSS pixels on the page. */
  function rect(x, y, w, h, z) {
    v.set(x - w / 2, y + h / 2, z).project(camera)
    const l = (v.x + 1) * 0.5 * W
    const t = (1 - v.y) * 0.5 * H
    v.set(x + w / 2, y - h / 2, z).project(camera)
    return { x: l, y: t, w: (v.x + 1) * 0.5 * W - l, h: (1 - v.y) * 0.5 * H - t }
  }

  function draw() {
    renderer.render(scene, camera)
    onPlace(
      machine.slots.map((s) => rect(s.at.x, s.at.y + MACHINE.row / 2 - 0.092, MACHINE.col, MACHINE.row, machine.LIP)),
      portrait ? null : rect(MACHINE.panel.x, MACHINE.panel.y, MACHINE.panel.w, MACHINE.panel.h, 0.02),
      open,
    )
  }

  let on = false
  let raf = 0
  let last = 0
  function loop(now) {
    raf = requestAnimationFrame(loop)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const moving = step(dt)
    if (!moving && !dirty) return // nothing changed: leave the last picture up
    dirty = false
    draw()
  }

  host.addEventListener('pointermove', (e) => {
    if (reducedMotion || e.pointerType !== 'mouse') return
    peek.toX = (e.clientX / W) * 2 - 1
    peek.toY = 1 - (e.clientY / H) * 2
  })
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => (dirty = true))
  new ResizeObserver(() => {
    if (!on) return
    resize()
    dirty = true
  }).observe(host)
  document.fonts.ready.then(() => (dirty = true))

  function reset() {
    if (sale) {
      const { slot } = sale
      slot.snack.position.set(slot.at.x, slot.at.y, machine.REST)
      slot.snack.rotation.set(0, 0, 0)
      slot.snack.scale.setScalar(1)
    }
    sale = null
    open = openTo = 0
  }

  return {
    /** Get everything onto the graphics card before the visit, so the room opens without a pause. */
    async prepare() {
      resize()
      step(0)
      await renderer.compileAsync(scene, camera)
      if (!on) renderer.render(scene, camera)
    },
    /** @param lit the tubes are already on (you walked up to it) */
    start(lit = false) {
      if (on) return
      on = true
      age = lit ? 9 : 0
      reset()
      resize()
      dirty = true
      last = performance.now()
      raf = requestAnimationFrame(loop)
    },
    stop() {
      on = false
      cancelAnimationFrame(raf)
      reset()
    },
    hover(i) {
      hover = i
    },
    /** Sell slot `i`: resolves when its snack is coming up to you. `quick` skips the coil. */
    vend(i, quick = false) {
      const slot = machine.slots[i]
      if (sale && sale.back) {
        sale.slot.snack.position.set(sale.slot.at.x, sale.slot.at.y, machine.REST)
        sale.slot.snack.rotation.set(0, 0, 0)
        sale.slot.snack.scale.setScalar(1)
      }
      if (!reducedMotion && !quick) sound('motor')
      return new Promise((done) => (sale = { slot, t: quick ? PUSH * 0.9 : 0, done }))
    },
    /** Put the snack back on its coil and turn back to the machine. */
    putBack() {
      openTo = 0
      if (!sale || sale.back) return
      const s = sale.slot.snack
      sale = { slot: sale.slot, t: 0, back: true, from: { pos: s.position.clone(), quat: s.quaternion.clone(), scale: s.scale.x } }
    },
  }
}
