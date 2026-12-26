// The Toolbox's door, to the left of the foyer's main door: the vending machine itself (the same one
// as inside, see toolboxMachine.js), let into the wall on a marble plinth. Its shelves idle at half
// light and come up when it's pointed at; walking in goes up to the glass until you're standing
// where the Toolbox begins. Drawn in the door's local space.
import * as THREE from 'three'
import { canvasTexture } from './materials.js'
import { matte } from './pbr.js'
import { buildMachine, standAt, MACHINE } from './toolboxMachine.js'

const PLINTH = 0.16
const PROUD = 0.16 // how far it stands out of the wall
const IDLE = 0.55 // the shelves' light when nobody is looking

/** What to cut out of the wall for it. */
export const TOOLBOX_HOLE = { w: MACHINE.w - 0.1, h: MACHINE.h + PLINTH - 0.06 }

export function toolboxStation({ add, additive, basic, wash, marble, x, wing, works, wallZ }) {
  // the foyer's cheap matte materials instead of the room's reflective ones
  const std = ({ color, map, emissive, emissiveMap, emissiveIntensity, side }) => {
    const o = { color, map, emissive, emissiveMap, emissiveIntensity, side }
    if (color && !emissive) Object.assign(o, { emissive: color, emissiveIntensity: 0.16 }) // enamel holds its colour in the dark
    for (const k in o) if (o[k] === undefined) delete o[k]
    return matte(o)
  }
  const machine = buildMachine({ works, name: wing.name, std, printed: true })
  const z = wallZ + PROUD
  add(machine.root, x, PLINTH, z)
  const plinth = add(new THREE.Mesh(new THREE.BoxGeometry(MACHINE.w + 0.24, PLINTH, PROUD + 0.12), marble), x, PLINTH / 2, wallZ + (PROUD + 0.12) / 2)
  plinth.receiveShadow = true

  // its light on the wall around it and on the floor in front
  const halo = add(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.2), additive(wash, 0xffb27a, 0.2)), x, PLINTH + 1.3, wallZ + 0.004)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), additive(wash, 0xffcf94, 0.14))
  pool.rotation.x = -Math.PI / 2
  add(pool, x, 0.008, z + 0.75)

  // what's in it, lettered on the plaster like the line under the show's title
  const line = `${works.length} tools I built to help me work`
  const draw = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(240, 228, 206, 0.9)'
    ctx.font = '400 84px Newsreader, Georgia, serif'
    ctx.fillText(line, w / 2, h / 2)
  }
  const tex = canvasTexture(1200, 128, draw)
  tex.anisotropy = 4
  document.fonts.load('400 40px Newsreader').then(() => {
    draw(tex.image.getContext('2d'), 1200, 128)
    tex.needsUpdate = true
  }, () => {})
  const top = PLINTH + MACHINE.h
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.29), basic(0xffffff, { map: tex, transparent: true, depthWrite: false })), x, top + 0.42, wallZ + 0.02)

  const light = (k) => [0, 1, 2].forEach((row) => machine.light(row, k))
  light(IDLE)
  return {
    lights: [
      [halo.material, 0.2, 0.36],
      [pool.material, 0.14, 0.26],
    ],
    setHover: (k) => light(IDLE + (1 - IDLE) * Math.round(k * 40) / 40),
    hit: { w: MACHINE.w, h: top + 0.6 },
    /** Where to stand so the view matches the Toolbox's own: a point on the glass and how tall the view is there. */
    view(w, h) {
      const s = standAt(w, h)
      return { x: x + s.x, y: PLINTH + s.y, z, tall: s.tall }
    },
  }
}
