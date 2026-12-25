// Living artworks: the centred frame swaps its screenshot for a muted loop of the live site.
// Only one video plays at a time; everything else stays a still image.
import * as THREE from 'three'
import { videoSrc } from './posters.js'

export function createLiving({ gallery, detail, projects, reducedMotion }) {
  const { posterMats, posterTextures } = gallery._internals
  const saveData = navigator.connection && navigator.connection.saveData
  const enabled = !reducedMotion && !saveData
  const entries = new Map()
  let active = -1
  let timer = null

  /** Put a picture in a work's frame. Stills and recordings decode their colour differently, so the shader changes too. */
  function show(pi, tex) {
    if (posterMats[pi].map === tex) return
    posterMats[pi].map = tex
    posterMats[pi].needsUpdate = true
  }

  function entry(pi) {
    if (!enabled || !projects[pi].url) return null
    if (entries.has(pi)) return entries.get(pi)
    const v = document.createElement('video')
    v.muted = true
    v.loop = true
    v.playsInline = true
    v.setAttribute('playsinline', '')
    v.setAttribute('aria-hidden', 'true')
    v.preload = 'auto'
    v.src = videoSrc(projects[pi])
    // Frames are copied through a 2D canvas so colours match the still posters exactly
    // (direct video uploads to WebGL can wash out on some GPUs/browsers).
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 600
    const ctx2d = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    // Have three treat it as a video: it then uploads plain RGBA and converts the colour in the shader.
    // Filling an sRGB texture instead took integrated GPUs 14 ms a frame rather than 3.
    tex.isVideoTexture = true
    tex.update = () => {}
    const e = { v, tex, ready: false, failed: false }
    const copyFrame = () => {
      if (!v.paused && !v.ended && !gallery.isCovered) {
        ctx2d.drawImage(v, 0, 0, canvas.width, canvas.height)
        tex.needsUpdate = true
        if (!e.ready) {
          e.ready = true
          if (active === pi) show(pi, tex)
        }
      }
      schedule()
    }
    const schedule = () =>
      'requestVideoFrameCallback' in v ? v.requestVideoFrameCallback(copyFrame) : requestAnimationFrame(copyFrame)
    v.addEventListener('playing', () => {
      v.classList.add('is-playing')
      if (!e.loop) {
        e.loop = true
        schedule()
      }
    })
    v.addEventListener('error', () => {
      e.failed = true
      show(pi, posterTextures[pi])
    })
    entries.set(pi, e)
    return e
  }

  function stop(pi) {
    const e = entries.get(pi)
    if (!e) return
    e.v.pause()
    show(pi, posterTextures[pi])
  }

  function activate(pi) {
    if (active === pi) return
    if (active >= 0 && !(detail.isOpen && detail.current === active)) stop(active)
    active = pi
    clearTimeout(timer)
    // small delay so flicking past frames does not start a dozen downloads
    timer = setTimeout(() => {
      if (active !== pi) return
      const e = entry(pi)
      if (!e || e.failed) return
      if (e.ready) show(pi, e.tex)
      e.v.play().catch(() => {})
    }, 380)
  }

  gallery.on('center', activate)

  // the detail view shows the same loop over its poster image
  detail.on('fill', (pi, media) => {
    media.querySelectorAll('video').forEach((v) => v.remove())
    const e = entry(pi)
    if (!e || e.failed) return
    media.appendChild(e.v)
    e.v.play().catch(() => {})
  })

  document.addEventListener('visibilitychange', () => {
    const e = entries.get(active)
    if (!e) return
    document.hidden ? e.v.pause() : e.v.play().catch(() => {})
  })
}
