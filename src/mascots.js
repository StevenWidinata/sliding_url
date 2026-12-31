// The mascots of the Studio's works, each standing beside its own painting: flat cut-outs, like the
// drawings they come from, that keep turning to face you. Walk up to a work and its mascot greets you.
import * as THREE from 'three'

const CELL = 256 // pixels per pose in the sheets in public/mascots
const FOOT = 8 / CELL // the gap under the feet in each pose
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

/**
 * `size` is how tall a pose's square is in the hall, `hit` how much of it (width, height) can be pointed at.
 * Poses: 0 is standing still, 1 is a blink; `greet` is played at `fps` with the body doing `move`.
 */
export const CAST = {
  mewy: { name: 'Mewy', about: 'Mewing Academy’s cat', cols: 4, rows: 1, size: 0.86, hit: [0.86, 0.86], greet: [2, 3, 2, 2, 3, 2, 2, 2], fps: 7, move: 'hop' },
  ping: { name: 'Ping', about: 'Zero Signal’s bat', cols: 4, rows: 4, size: 1.3, hit: [0.62, 0.78], greet: range(2, 15), fps: 10, move: 'swing', hangs: true },
  shift: { name: 'Shift', about: 'Glitch Type’s pangolin', cols: 4, rows: 3, size: 1.75, hit: [0.7, 0.3], greet: [...range(3, 10), ...range(3, 10), 2, 2], fps: 13, move: 'roll' },
  raccoon: { name: 'The raccoon', about: 'Sketchy’s judge', cols: 4, rows: 1, size: 1.2, hit: [0.8, 0.88], greet: [2, 3, 2, 3, 2, 3, 2, 2, 2], fps: 7, move: 'hop' },
  pip: { name: 'Pip', about: 'Xentinel’s penguin', cols: 4, rows: 1, size: 1.2, hit: [0.62, 0.9], greet: [2, 3, 2, 3, 2, 3, 3, 2], fps: 7, move: 'hop' },
  reelo: { name: 'Reelo', about: 'The film reel', cols: 3, rows: 1, size: 0.92, hit: [0.9, 0.84], greet: [2, 2, 2, 2, 2, 2, 2, 2], fps: 7, move: 'spin' },
  lyso: { name: 'Lyso', about: 'Lysogenic’s germ', cols: 2, rows: 1, size: 1.15, hit: [0.6, 0.86], greet: [0, 0, 1, 0, 0, 0, 0], fps: 7, move: 'hop' },
  whiff: { name: 'Whiff', about: 'Trasher’s skunk', cols: 4, rows: 2, size: 1.2, hit: [0.78, 0.84], greet: [2, 3, 2, 3, 2, 3, 4, 4, 4, 4], fps: 7, move: 'hop' },
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (t) => t * t * (3 - 2 * t)

/** What the body does over a greeting, t from 0 to 1. Everything starts and ends at rest. */
const MOVES = {
  /** Two hops, with a squash before and after each. */
  hop(b, t) {
    const k = clamp01(t / 0.78) * 2
    const u = k >= 2 ? 0 : k % 1
    const up = Math.sin(clamp01((u - 0.18) / 0.64) * Math.PI)
    const squash = Math.max(0, Math.sin((u / 0.18) * Math.PI) * (u < 0.18), Math.sin(((u - 0.82) / 0.18) * Math.PI) * (u > 0.82))
    b.y = up * 0.2
    b.sy = 1 + up * 0.05 - squash * 0.1
    b.sx = 1 - up * 0.03 + squash * 0.07
  },
  /** Rolls out toward the middle of the hall and back. */
  roll(b, t) {
    b.x = -Math.sin(smooth(clamp01(t / 0.88)) * Math.PI) * 0.7
  },
  /** One full turn, in the eight steps a pixel drawing would take. */
  spin(b, t) {
    b.turn = (-Math.PI * 2 * Math.floor(smooth(clamp01(t / 0.8)) * 8)) / 8
  },
  swing(b, t) {
    b.tilt = Math.sin(t * Math.PI * 3) * 0.13 * (1 - t)
  },
}

/**
 * @param shadowMap a soft round blot, for where they touch the floor
 * @param barY the height of the roof's iron bar over them, for the one who hangs
 */
export function createMascots({ manager, shadowMap, wireMat, barY, reducedMotion }) {
  const loader = new THREE.TextureLoader(manager)
  const tint = new THREE.Color(1, 1, 1)
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, color: 0x000000 })
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const quad = new THREE.PlaneGeometry(1, 1)
  const mats = {} // the copies round the ring share one: no two of them can be seen at once
  const all = []
  const hitTargets = []

  function material(id) {
    if (mats[id]) return mats[id]
    const c = CAST[id]
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
    m.map = loader.load(`/mascots/${id}.webp`, () => {
      for (const k of all) if (k.id === id) k.mesh.visible = true
    })
    m.map.colorSpace = THREE.SRGBColorSpace
    m.map.repeat.set(1 / c.cols, 1 / c.rows)
    m.color.copy(tint)
    return (mats[id] = m)
  }

  function pose(k, n) {
    if (k.pose === n) return
    k.pose = n
    const { cols, rows } = CAST[k.id]
    k.mesh.material.map.offset.set((n % cols) / cols, 1 - (Math.floor(n / cols) + 1) / rows)
  }

  /** Put a mascot at a point on the floor. Returns the group to draw or hide with the rest of the slot. */
  function add(id, slot, position) {
    const c = CAST[id]
    const root = new THREE.Group() // turns to face you
    root.position.copy(position)
    const body = new THREE.Group() // hops, rolls and swings about the feet (or the bar it hangs from)
    const mesh = new THREE.Mesh(quad, material(id))
    mesh.scale.setScalar(c.size)
    mesh.visible = false // until its picture is in
    mesh.renderOrder = 3 // over the shadows and the light on the floor
    const hit = new THREE.Mesh(quad) // never drawn
    hit.visible = false
    hit.scale.set(c.size * c.hit[0], c.size * c.hit[1], 1)
    hit.userData = { mascot: id, slot }
    const home = c.hangs ? 2.55 : 0
    body.position.y = home
    const mid = (c.hangs ? -1 : 1) * c.size * (0.5 - FOOT)
    mesh.position.y = mid
    hit.position.set(0, (c.hangs ? -1 : 1) * hit.scale.y * 0.5, 0.01)
    body.add(mesh, hit)
    root.add(body)
    let shadow = null
    if (c.hangs) {
      // a trapeze: two wires from the roof to the ends of its bar
      for (const s of [-1, 1]) {
        const x = s * c.size * 0.17
        const drop = barY - home
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, Math.hypot(x, drop), 5), wireMat)
        wire.position.set(x / 2, home + drop / 2, 0)
        wire.rotation.z = Math.atan2(x, drop)
        root.add(wire)
      }
    } else {
      shadow = new THREE.Mesh(shadowGeo, shadowMat)
      shadow.scale.set(c.size * c.hit[0] * 1.5, 1, c.size * 0.55)
      shadow.position.y = 0.008
      shadow.renderOrder = 1
      root.add(shadow)
    }
    const k = { id, slot, root, body, mesh, shadow, home, mid, pose: -1, t: -1, near: false, blinkAt: 2 + Math.random() * 3, hover: 0 }
    all.push(k)
    hitTargets.push(hit)
    pose(k, 0)
    return root
  }

  const greet = (k) => {
    if (k.t < 0) k.t = 0
  }

  const b = {}
  return {
    add,
    hitTargets,
    /** Ping sleeps upside down, wings out: it needs a little more room beside the frame. */
    hangs: (id) => !!CAST[id].hangs,
    labelOf: (id) => ({ title: CAST[id].name, sub: CAST[id].about }),
    /** Say hello again (it was clicked). */
    poke(slot) {
      const k = all.find((o) => o.slot === slot)
      if (k) greet(k)
    },
    setPalette(color, shadow) {
      tint.copy(color)
      for (const id in mats) mats[id].color.copy(color)
      shadowMat.opacity = shadow
    },
    /**
     * @param at the slot you've stopped in front of, -1 while walking
     * @param hovered the slot of the mascot under the pointer
     */
    update(dt, time, camera, at, hovered) {
      for (const k of all) {
        if (k.near !== (k.slot === at)) {
          k.near = !k.near
          if (k.near) greet(k)
        }
        if (!k.root.visible) continue
        const c = CAST[k.id]
        k.root.rotation.y = Math.atan2(camera.position.x - k.root.position.x, camera.position.z - k.root.position.z)
        k.hover += ((hovered === k.slot ? 1 : 0) - k.hover) * (1 - Math.exp(-dt * 12))

        Object.assign(b, { x: 0, y: 0, sx: 1, sy: 1, turn: 0, tilt: 0 })
        if (k.t >= 0) {
          k.t += dt
          const long = c.greet.length / c.fps
          if (k.t >= long) {
            k.t = -1
            pose(k, 0)
          } else if (reducedMotion) pose(k, c.greet[c.greet.length - 1])
          else {
            pose(k, c.greet[Math.floor(k.t * c.fps)])
            MOVES[c.move](b, k.t / long)
          }
        } else if (!reducedMotion) {
          k.blinkAt -= dt
          pose(k, k.blinkAt < 0 ? 1 : 0)
          if (k.blinkAt < -0.13) k.blinkAt = 2.4 + Math.random() * 3.6
          if (c.hangs) b.tilt = Math.sin(time * 1.1) * 0.025
          else b.sy = 1 + Math.sin(time * 2.1 + k.slot) * 0.008
        }
        const s = 1 + k.hover * 0.05
        k.body.position.set(b.x, k.home + b.y, 0)
        k.body.scale.set(b.sx * s, b.sy * s, 1)
        k.body.rotation.z = b.tilt
        k.mesh.rotation.z = b.turn
        if (k.shadow) {
          k.shadow.position.x = b.x
          k.shadow.scale.x = c.size * c.hit[0] * 1.5 * (1 - b.y * 1.2)
        }
      }
    },
  }
}
