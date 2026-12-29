// The foyer's left-hand centerpiece: Zenobia, a marble queen carved by Harriet Hosmer in about 1859
// (the real statue, 3D-scanned), carrying an old television on her head the way a caryatid carries a
// roof. Around her pedestal turns a carousel of small framed works, every work in the show. The frame
// passing the front is the one on the TV, which flicks to static between channels like an old set and
// throws the picture's colour over the marble. Point at a frame and the carousel stops and the TV
// tunes to it; click a frame (or the TV) to go straight to that work.
// Drawn in the door's local space (x along the wall, y up, z out toward the visitor).
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { lit } from './pbr.js'
import { UNREFLECTED } from './merge.js'
import { videoSrc } from './posters.js'

const TAU = Math.PI * 2
const HOLD = 6 // seconds each work spends at the front of the carousel
const STATIC = 0.3 // seconds of static between channels

// sizes, in metres
const SCALE = 1.12
const FACING = 0.42 // the figure turns toward where the visitor stands
const STEP_R = 1.5 // the stone step the carousel stands on
const RING_R = 1.24 // where the frames turn
const FRAME_W = 0.46
const FRAME_H = FRAME_W / 1.6
const FRAME_Y = 0.52 // the frames' centres
const PED_R = 0.5 // the pedestal under the figure
const PED_H = 0.86
const STATUE_H = 1.98
const TV_SCALE = 2.25 // the scanned set is 0.6 wide
const TV_W = 0.6 * TV_SCALE
const TV_H = 0.457 * TV_SCALE
// the glass, measured on the TV model
const GLASS = { x: -0.0655, y: 0.259, z: 0.1725, w: 0.386, h: 0.293, bulge: 0.0215 }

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
  ctx.font = `400 ${Math.round(h * 0.16)}px 'Jersey 15', monospace`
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

/** The picture tube's face: a plane that swells toward the visitor, cropped to the tube's shape. */
function tubeGeometry(lift) {
  const g = new THREE.PlaneGeometry(GLASS.w, GLASS.h, 24, 18)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / GLASS.w) * 2
    const v = (p.getY(i) / GLASS.h) * 2
    p.setZ(i, GLASS.z + lift + GLASS.bulge * (1 - u * u) * (1 - v * v))
  }
  g.computeVertexNormals()
  return g
}

/** A picture's overall colour, for the light the TV throws. */
function averageColor(texture, out) {
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 4
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(texture.image, 0, 0, 4, 4)
    const d = ctx.getImageData(0, 0, 4, 4).data
    let r = 0, g = 0, b = 0
    for (let i = 0; i < d.length; i += 4) (r += d[i]), (g += d[i + 1]), (b += d[i + 2])
    out.setRGB(r / 4080, g / 4080, b / 4080, THREE.SRGBColorSpace)
    // a screen always lifts the room a little, even on a dark picture
    const top = Math.max(out.r, out.g, out.b, 0.001)
    return out.multiplyScalar(1 / top).lerp(new THREE.Color(0.72, 0.86, 1), 0.35)
  } catch {
    return out.set(0xb8d4ff)
  }
}

/**
 * @param works every work in the show, in carousel order
 * @param posterOf a work's poster texture
 * @param playVideo play the works' recordings on the TV (otherwise it shows their stills)
 * @param marble the foyer's carved stone
 * @param onBuilt called when the scans have arrived (the shadows need drawing again)
 * @returns the hit meshes (each carrying userData.wing and userData.slug), its hover lights, and
 *          setHover / update / labelOf for the foyer
 */
export function centerpiece({ add, basic, additive, wash, brass, marble, env, manager, x, z, wallZ, works, posterOf, playVideo, reducedMotion, onBuilt = () => {} }) {
  const root = new THREE.Group()
  add(root, x, 0, z).scale.setScalar(SCALE)
  const darkStone = lit({ color: 0x17191f, roughness: 0.22, envMap: env, envMapIntensity: 1.1 }, 0.6)
  const solid = (geo, mat, px, py, pz, parent = root) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(px, py, pz)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const at = (mesh, px, py, pz, parent = root) => {
    mesh.position.set(px, py, pz)
    parent.add(mesh)
    return mesh
  }

  // ---------- the step, and a turned pedestal ----------
  solid(new THREE.CylinderGeometry(STEP_R, STEP_R + 0.05, 0.1, 96), darkStone, 0, 0.05, 0)
  const ped = [
    [0, 0], [0.13, 0], [0.13, 0.07], [0.115, 0.085], [0.1, 0.09], [0.1, 0.12], [0.07, 0.145], [0.03, 0.15], [0.02, 0.18],
    [0, 0.2], [0, 0.58], [0.015, 0.61], [0.05, 0.63], [0.05, 0.66], [0.1, 0.69], [0.11, 0.72], [0.11, 0.76], [0, 0.76],
  ].map(([r, y], i) => new THREE.Vector2(i === 0 || i === 17 ? 0 : PED_R + r, y))
  solid(new THREE.LatheGeometry(ped, 96), marble, 0, 0.1, 0)
  at(new THREE.Mesh(new THREE.TorusGeometry(PED_R + 0.004, 0.012, 8, 96), brass), 0, 0.32, 0).rotation.x = Math.PI / 2
  at(new THREE.Mesh(new THREE.TorusGeometry(PED_R + 0.004, 0.012, 8, 96), brass), 0, 0.66, 0).rotation.x = Math.PI / 2

  // ---------- the queen ----------
  const figure = new THREE.Group()
  figure.rotation.y = FACING
  at(figure, 0, PED_H, 0)
  // polished marble; COLOR_0 carries how deep in a fold each point sits
  const skin = lit({ color: 0xf1ece2, roughness: 0.42, vertexColors: true, envMap: env, envMapIntensity: 0.75 }, 0.4)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  const arrivals = [] // settle when each scan is in, or has failed
  const arrival = () => {
    let done
    arrivals.push(new Promise((r) => (done = r)))
    return done
  }
  const statueIn = arrival()
  const setIn = arrival()
  const CROWN = STATUE_H * 0.962 // where the set's cushion rests on her
  loader.load(
    '/models/zenobia.glb',
    ({ scene }) => {
      const turned = new THREE.Group()
      turned.add(scene)
      turned.rotation.set(-Math.PI / 2, 0, 0) // the scan's z is up
      const body = new THREE.Group()
      body.add(turned)
      const box = new THREE.Box3().setFromObject(turned)
      const k = STATUE_H / (box.max.y - box.min.y)
      const mid = box.getCenter(new THREE.Vector3())
      turned.position.set(-mid.x, -box.min.y, -mid.z)
      body.scale.setScalar(k)
      body.rotation.y = Math.PI // her face is on the scan's far side
      scene.traverse((o) => {
        if (!o.isMesh) return
        o.material = skin
        o.layers.set(UNREFLECTED) // the step hides her reflection anyway
        o.castShadow = o.receiveShadow = true
      })
      figure.add(body)
      onBuilt()
      statueIn()
    },
    undefined,
    () => {
      tv.position.y = 0 // no figure: stand the set on the pedestal
      statueIn()
    },
  )

  // ---------- the television ----------
  const tv = new THREE.Group()
  at(tv, 0, CROWN, 0.02, figure)
  // the block between crown and set, as on a caryatid
  solid(new THREE.CylinderGeometry(0.25, 0.15, 0.1, 48), marble, 0, 0.02, 0, tv)
  solid(new THREE.BoxGeometry(0.6, 0.05, 0.52), marble, 0, 0.09, 0, tv)
  const set = new THREE.Group()
  at(set, 0, 0.115, 0.05, tv).scale.setScalar(TV_SCALE)
  loader.load('/models/television.glb', ({ scene }) => {
    scene.traverse((o) => {
      if (!o.isMesh) return
      const { map, normalMap, roughnessMap } = o.material
      o.material = lit({ map, normalMap, roughnessMap, metalnessMap: roughnessMap, metalness: 1, color: 0xf6e6d4, envMap: env, envMapIntensity: 1.5 })
      o.castShadow = o.receiveShadow = true
    })
    set.add(scene)
    onBuilt()
    setIn()
  }, undefined, setIn)
  const screenGeo = tubeGeometry(0.0015)
  // show the middle of the 16:10 picture: the tube is nearly square
  const uv = screenGeo.attributes.uv
  const crop = GLASS.w / GLASS.h / 1.6
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * crop)
  const screenMat = basic(0xffffff, { map: posterOf(works[0]), toneMapped: false })
  at(new THREE.Mesh(screenGeo, screenMat), GLASS.x, GLASS.y, 0, set)
  const overlayCanvas = document.createElement('canvas')
  overlayCanvas.width = 640
  overlayCanvas.height = 484
  const overlayTex = new THREE.CanvasTexture(overlayCanvas)
  overlayTex.colorSpace = THREE.SRGBColorSpace
  overlayTex.anisotropy = 4
  const overlay = at(new THREE.Mesh(tubeGeometry(0.003), basic(0xffffff, { map: overlayTex, transparent: true, depthWrite: false, toneMapped: false })), GLASS.x, GLASS.y, 0, set)
  overlay.renderOrder = 1
  // the glass only adds what it reflects: the chandeliers, the doorway
  const glass = at(new THREE.Mesh(tubeGeometry(0.0045), lit({ color: 0x000000, roughness: 0.16, envMap: env, envMapIntensity: 0.8, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })), GLASS.x, GLASS.y, 0, set)
  glass.renderOrder = 2
  // rabbit ears
  const steel = lit({ color: 0xcfd3d8, metalness: 1, roughness: 0.22, envMap: env })
  const puck = solid(new THREE.SphereGeometry(0.06, 24, 12, 0, TAU, 0, Math.PI / 2), lit({ color: 0x141210, roughness: 0.4, envMap: env }), 0, 0.115 + TV_H - 0.01, -0.12, tv)
  for (const [lean, len] of [[0.52, 0.72], [-0.4, 0.82]]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, len, 8).translate(0, len / 2, 0), steel)
    ant.rotation.z = -lean
    ant.position.y = 0.04
    puck.add(ant)
    at(new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), steel), Math.sin(lean) * len, 0.04 + Math.cos(lean) * len, 0, puck)
  }

  // the picture's own light: over her face and shoulders, and on the wall behind
  const glow = new THREE.PointLight(0xb8d4ff, 2.2, 6, 1.8)
  at(glow, -0.12, 0.3, 0.95, tv)
  const glowTo = new THREE.Color(0xb8d4ff)
  const topY = (PED_H + CROWN + 0.115 + TV_H / 2) * SCALE
  const tvWash = add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), additive(wash, 0x9fb6cc, 0.1)), x, topY, wallZ + 0.03)

  // ---------- the carousel of framed works ----------
  const carousel = new THREE.Group()
  at(carousel, 0, 0, 0)
  const N = works.length
  const step = TAU / N
  // one brass rail set into the step, with a slim stand for each frame
  at(new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.02, 10, 128), brass), 0, 0.11, 0, carousel).rotation.x = Math.PI / 2
  const frameGeo = new THREE.BoxGeometry(FRAME_W + 0.04, FRAME_H + 0.04, 0.02)
  const posterGeo = new THREE.PlaneGeometry(FRAME_W, FRAME_H)
  const postGeo = new THREE.CylinderGeometry(0.009, 0.013, 1, 10)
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
    // the same picture on the back: you pass behind the frames on the way to the Toolbox
    const back = at(new THREE.Mesh(posterGeo, mat), 0, 0, -0.012, f)
    back.rotation.y = Math.PI
    back.userData = poster.userData
    hitTargets.push(poster, back)
    const below = FRAME_Y - FRAME_H / 2 - 0.11
    const post = at(new THREE.Mesh(postGeo, brass), 0, 0.11 + below / 2, RING_R - 0.012, holder)
    post.scale.y = below
    return { p, f, mat, lift: 0, hover: 0 }
  })
  // the TV can be clicked too: it stands for whatever it's showing
  const tvHit = new THREE.Mesh(new THREE.BoxGeometry(TV_W + 0.1, TV_H + 0.1, 1), new THREE.MeshBasicMaterial({ visible: false }))
  at(tvHit, 0, 0.115 + TV_H / 2, 0, tv)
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
  document.fonts.load("400 40px 'Jersey 15'").then(() => channel >= 0 && paintOverlay(), () => {})

  function showPicture() {
    const p = works[channel]
    const ready = video && video.dataset.slug === p.slug && video.readyState >= 2
    screenMat.map = ready ? videoTex : posterOf(p)
    screenMat.needsUpdate = true
    averageColor(posterOf(p), glowTo)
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
    root, carousel, tv, // left out when the still parts are merged
    hitTargets,
    lights: [
      [tvWash.material, 0.1, 0.2],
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
      return { title: p.title, sub: p.wing === 'arena' ? `Built for ${p.competition}, in the Arena` : p.wing === 'toolbox' ? `${p.code} in the Toolbox` : 'In the Studio' }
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
      // the light follows the picture, and jumps with the static
      glow.color.lerp(glowTo, k * 0.5)
      tvWash.material.color.copy(glow.color)
      glow.intensity = staticLeft > 0 ? 1.2 + Math.random() * 2.4 : 2.2
      for (let i = 0; i < N; i++) {
        const fr = frames[i]
        const a = wrap(angle + i * step)
        const atFront = Math.exp(-((a / (step * 0.7)) ** 2))
        const isHover = hovered && !hovered.tv && hovered.slug === fr.p.slug ? 1 : 0
        fr.lift += (Math.max(atFront, isHover) - fr.lift) * k
        fr.f.position.y = FRAME_Y + 0.06 * fr.lift
        fr.f.scale.setScalar(1 + 0.1 * fr.lift)
        fr.mat.color.setScalar(0.72 + 0.28 * fr.lift)
      }
    },
  }
}
