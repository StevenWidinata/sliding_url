// Archways between the wings: where one wing ends and the next begins, the hall passes under a
// pair of pilasters and a lintel, like walking from one room of a museum into the next. The
// lintel carries the name of the wing ahead in brass, on the face you walk up to (the camera
// always looks along the walk, so the far face only gets its brass edge).
import * as THREE from 'three'

const PIER_W = 0.7 // pilaster width, along the walk
const PIER_D = 0.36 // how far a pilaster stands off the wall
const DEPTH = 0.62 // lintel thickness, along the walk
const OPEN_H = 4.55 // clear height under the lintel
const SIGN_W = 5.4
const SIGN_H = SIGN_W * (384 / 2048)

const pad = (n) => String(n).padStart(2, '0')

/** "Arena" in Archivo, with "Built for competitions · Nos. 09–11" in italic Newsreader under it. */
function drawSign(ctx, w, h, wing, nos) {
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  ctx.font = '500 190px Archivo, sans-serif'
  ctx.fillText(wing.name, w / 2, h * 0.56)
  ctx.font = 'italic 400 76px Newsreader, Georgia, serif'
  ctx.fillText(`${wing.about} · ${nos}`, w / 2, h * 0.9)
}

/**
 * @param boundaries [{ th, ahead }] — the ring angle of each archway and the wing it opens
 *   onto, as { wing, nos } where nos is that wing's number range.
 * @param place (th, out) => sets out to the point on the hall's centre line at angle th
 * @param along (th, out) => sets out to the walking direction at angle th
 */
export function createArchways({ scene, boundaries, hallW, hallH, place, along }) {
  const stoneMat = new THREE.MeshBasicMaterial()
  const brassMat = new THREE.MeshBasicMaterial()
  const signMats = []
  const signs = []

  const pierGeo = new THREE.BoxGeometry(PIER_D, OPEN_H, PIER_W)
  const capGeo = new THREE.BoxGeometry(PIER_D + 0.08, 0.06, PIER_W + 0.08) // brass band where pier meets lintel
  const lintelH = hallH - OPEN_H
  const lintelGeo = new THREE.BoxGeometry(hallW, lintelH, DEPTH)
  const edgeGeo = new THREE.BoxGeometry(hallW - PIER_D * 2, 0.03, 0.012)
  const signGeo = new THREE.PlaneGeometry(SIGN_W, SIGN_H)

  const signTexture = (side) => {
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 384
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const paint = () => {
      drawSign(c.getContext('2d'), c.width, c.height, side.wing, side.nos)
      tex.needsUpdate = true
    }
    paint()
    signs.push(paint)
    return tex
  }

  const v = new THREE.Vector3()
  const dir = new THREE.Vector3()
  for (const b of boundaries) {
    const arch = new THREE.Group() // local: z along the walk, x across the hall (toward the centre of the ring)
    place(b.th, arch.position)
    arch.lookAt(v.copy(arch.position).add(along(b.th, dir)))
    for (const s of [-1, 1]) {
      const x = s * (hallW / 2 - PIER_D / 2)
      const pier = new THREE.Mesh(pierGeo, stoneMat)
      pier.position.set(x, OPEN_H / 2, 0)
      const cap = new THREE.Mesh(capGeo, brassMat)
      cap.position.set(x, OPEN_H - 0.03, 0)
      arch.add(pier, cap)
    }
    const lintel = new THREE.Mesh(lintelGeo, stoneMat)
    lintel.position.set(0, OPEN_H + lintelH / 2, 0)
    arch.add(lintel)

    // a brass edge along the underside of both faces
    for (const face of [-1, 1]) {
      const edge = new THREE.Mesh(edgeGeo, brassMat)
      edge.position.set(0, OPEN_H + 0.12, face * (DEPTH / 2 + 0.006))
      arch.add(edge)
    }
    // the wing's name, on the face that turns toward whoever walks up to it
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(b.ahead), transparent: true, depthWrite: false })
    signMats.push(mat)
    const sign = new THREE.Mesh(signGeo, mat)
    sign.position.set(0, OPEN_H + 0.12 + (lintelH - 0.12) / 2, -(DEPTH / 2 + 0.008))
    sign.rotation.y = Math.PI
    arch.add(sign)
    scene.add(arch)
  }

  // the lettering waits for its fonts, then repaints
  Promise.all([
    document.fonts.load('500 80px Archivo'),
    document.fonts.load('italic 400 40px Newsreader'),
  ]).then(() => signs.forEach((paint) => paint()), () => {})

  return {
    /** Stone takes the wall colour, a shade darker, like the doorway; lettering and trim are brass. */
    setColors(wall, brass) {
      stoneMat.color.copy(wall).multiplyScalar(0.9)
      brassMat.color.copy(brass)
      signMats.forEach((m) => m.color.copy(brass))
    },
  }
}
