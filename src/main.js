import * as THREE from 'three'
import './styles/base.css'
import './styles/hud.css'
import './styles/detail.css'
import './styles/intro.css'
import './styles/search.css'
import './styles/arena.css'
import { projects, allWorks, arenaWorks, competitions, WINGS } from './projects.js'
import { createGallery, webglAvailable } from './gallery.js'
import { createHud, addPill } from './ui.js'
import { createDetail } from './detail.js'
import { createIntro } from './intro.js'
import { createAudio } from './audio.js'
import { createLiving } from './living.js'
import { createNameplates } from './nameplates.js'
import { fetchStatus, statusInfo, statusDot } from './status.js'
import { createIndexView } from './indexview.js'
import { createPalette } from './palette.js'
import { createTheme, THEME_ICONS } from './theme.js'
import { createTilt } from './tilt.js'
import { createArena } from './arena.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const lowPower = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
const hasWebGL = webglAvailable()

const theme = createTheme()

const manager = new THREE.LoadingManager()
const audio = createAudio()
const enterHooks = [() => audio.start()]
let entered = false
let enter = () => {}
// the wing doors in the foyer become clickable once the entrance is ready
let introReady = false
let foyerTarget = null
// a link into the Arena (/#arena, /#arena/slug or an Arena work's /#slug) makes Enter go there
const linkedArena = (() => {
  const [first, second] = location.hash.slice(1).split('/')
  return first === 'arena' || arenaWorks.some((p) => p.slug === (first === 'arena' ? second : first))
})()
const intro = createIntro({
  manager,
  count: allWorks.length,
  wings: WINGS,
  linked: linkedArena ? WINGS.find((w) => w.id === 'arena') : null,
  reducedMotion,
  onEnter: (wing) => enter(wing),
  onReady: () => {
    introReady = true
    foyerTarget?.setFoyerPickable(true)
    // phones want the sound set up inside the tap itself
    if (matchMedia('(pointer: fine)').matches) (window.requestIdleCallback || setTimeout)(() => audio.prepare(), { timeout: 1200 })
  },
})

/** Stand-in used when WebGL is unavailable: the Index grid becomes the whole site. */
function galleryStub() {
  return {
    current: -1,
    on() {},
    start() {},
    setTheme() {},
    setInteractive() {},
    setTilt() {},
    setFoyerPickable() {},
    playIntro() {},
    reveal() {},
    next() {},
    prev() {},
    goToProject: async () => {},
    dollyTo: async () => {},
    centerRect: () => ({ left: innerWidth / 2, top: innerHeight / 2, width: 1, height: 1 }),
  }
}

async function boot() {
  // posters draw text with Archivo, so wait (briefly) for it
  await Promise.race([document.fonts.load('800 40px Archivo'), new Promise((r) => setTimeout(r, 2500))])

  const gallery = hasWebGL
    ? createGallery({ container: document.getElementById('stage'), projects, works: allWorks, manager, reducedMotion, lowPower })
    : galleryStub()
  gallery.setTheme(theme.current)
  foyerTarget = gallery
  if (introReady) gallery.setFoyerPickable(true)
  // a door goes into its wing; a work on the centerpiece goes into its wing and straight to it
  gallery.on('foyerPick', (wing, slug) => {
    if (slug) history.replaceState(null, '', wing === 'arena' ? `#arena/${slug}` : `#${slug}`)
    intro.enter(wing)
  })

  let detail = null
  const open = (pi) => detail && detail.open(pi)

  const hud = createHud(document.getElementById('hud'), projects, {
    onPrev: () => gallery.prev(),
    onNext: () => gallery.next(),
    onOpen: () => open(gallery.current),
    onGo: (pi) => {
      hud.hideHint()
      gallery.goToProject(pi)
    },
  })
  gallery.on('center', (pi) => hud.setProject(pi))
  gallery.on('open', open)
  gallery.on('interact', () => hud.hideHint())
  detail = createDetail({ projects, gallery, hud, reducedMotion })

  // the Arena: competition works, on a desktop of their own (from its door, the HUD, the index or search)
  let index = null
  const arena = createArena({
    competitions,
    reducedMotion,
    lowPower,
    sound: (kind) => audio.blip(kind),
    onOpen: () => gallery.setCovered?.(true), // it fills the screen, so the hall can stop drawing
    onClose: () => {
      if (!hasWebGL) return
      gallery.setCovered(false)
      // back in the Studio: the first time, this is where the hall first shows
      gallery.reveal()
      if (index.isOpen) return
      gallery.setInteractive(true)
      hud.setVisible(true)
    },
  })
  let arenaSlug = null // the file to open when the walk through its door arrives
  const openArena = async (slug = null) => {
    if (detail.isOpen) await detail.close()
    if (hasWebGL && index.isOpen) index.close()
    gallery.setInteractive(false)
    hud.setVisible(false)
    arena.open(slug)
  }
  gallery.on('arrived', (pi) => detail.open(pi, { quick: true }))
  gallery.on('through', (wing) => {
    if (wing !== 'arena') return
    arena.open(arenaSlug)
    arenaSlug = null
  })

  // index grid + Ctrl+K search
  index = createIndexView({
    projects,
    competitions,
    gallery,
    hud,
    getDetail: () => detail,
    onArena: (slug) => openArena(slug),
    standalone: !hasWebGL,
  })
  const palette = createPalette({
    projects: allWorks,
    onPick: async (i) => {
      if (!entered) return
      const p = allWorks[i]
      if (arena.has(p.slug)) return openArena(p.slug)
      if (arena.isOpen) arena.close()
      const pi = projects.indexOf(p)
      if (detail.isOpen) await detail.close()
      if (index.isOpen) index.close()
      if (!hasWebGL) return index.openProject(pi)
      await gallery.goToProject(pi)
      detail.open(pi)
    },
  })
  addPill(hud.pills, {
    label: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4.5l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor"/></svg><span class="pill__text">Arena</span>`,
    title: 'Open the Arena: works built for competitions',
    onClick: () => openArena(),
    order: 2,
  })
  addPill(hud.pills, {
    label: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span class="pill__text">${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</span>`,
    title: 'Search works (Ctrl+K)',
    onClick: () => palette.open(),
    order: 1,
  })
  addPill(hud.pills, {
    label: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" fill="currentColor"/><rect x="14" y="3" width="7" height="7" fill="currentColor"/><rect x="3" y="14" width="7" height="7" fill="currentColor"/><rect x="14" y="14" width="7" height="7" fill="currentColor"/></svg><span class="pill__text">Index</span>`,
    title: 'Index of all works',
    onClick: () => index.open(),
    order: 2.5,
  })

  if (hasWebGL) createLiving({ gallery, detail, projects, reducedMotion })

  // live status: nameplates on the wall, the wall label, index, search and detail view
  const nameplates = hasWebGL ? createNameplates({ gallery, projects }) : null
  nameplates?.setTheme(theme.current)
  let sites // undefined while checking
  const statusHtml = (pi) => {
    const info = statusInfo(projects[pi], sites)
    return `${statusDot(info.state)}<span>${info.label}</span>`
  }
  const refreshStatusText = () => {
    if (gallery.current >= 0) hud.setStatus(statusHtml(gallery.current))
    if (detail.current >= 0) {
      detail.statusEl.innerHTML = statusHtml(detail.current)
      detail.statusEl.hidden = false
    }
  }
  gallery.on('center', refreshStatusText)
  detail.on('fill', refreshStatusText)
  fetchStatus().then((s) => {
    sites = s
    nameplates?.setSites(s)
    index.setSites(s)
    palette.setSites(s)
    arena.setSites(s)
    refreshStatusText()
  })

  // light / dark
  const themePill = addPill(hud.pills, { label: '', onClick: () => theme.toggle(), order: 3 })
  const syncTheme = (name) => {
    themePill.innerHTML = THEME_ICONS[name]
    const label = name === 'dark' ? 'Switch to the white gallery (T)' : 'Switch to the night gallery (T)'
    themePill.setAttribute('aria-label', label)
    themePill.title = label
  }
  syncTheme(theme.current)
  theme.onChange((name, animate) => {
    syncTheme(name)
    gallery.setTheme(name, animate)
    nameplates?.setTheme(name)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 't' || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return
    if (entered) theme.toggle()
  })

  // sound
  const soundPill = addPill(hud.pills, {
    label: `<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="pill__text">Sound</span>`,
    onClick: () => audio.toggle(),
    order: 4,
  })
  soundPill.classList.add('pill--sound')
  const syncSound = (muted) => {
    soundPill.classList.toggle('is-muted', muted)
    soundPill.setAttribute('aria-label', muted ? 'Turn sound on (M)' : 'Mute sound (M)')
    soundPill.title = muted ? 'Turn sound on (M)' : 'Mute sound (M)'
  }
  syncSound(audio.muted)
  audio.onChange(syncSound)
  gallery.on('center', () => entered && audio.tick())
  detail.on('open', () => audio.chime(true))
  detail.on('close', () => audio.chime(false))
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return
    if (entered) audio.toggle()
  })

  // phones: tilt to look around (iOS asks permission on the Enter tap)
  if (hasWebGL) {
    const tilt = createTilt({ gallery, reducedMotion })
    enterHooks.push(() => tilt.request())
  }

  gallery.setInteractive(false)
  hud.setVisible(false)
  gallery.start()
  if (hasWebGL) requestAnimationFrame(() => intro.sceneReady())
  else intro.ready()

  enter = (wing = null) => {
    entered = true
    gallery.setFoyerPickable(false)
    enterHooks.forEach((fn) => fn())
    // a link to the Arena (/#arena, /#arena/slug, or an Arena work's /#slug) goes in through its door
    const [first, second] = location.hash.slice(1).split('/')
    const hashSlug = first === 'arena' ? second : first
    if (first === 'arena' || arena.has(hashSlug)) {
      if (wing === null || wing === 'arena') {
        wing = 'arena'
        arenaSlug = arena.has(hashSlug) ? hashSlug : null
      } else history.replaceState(null, '', location.pathname) // chose the Studio's door instead
    }
    if (wing === 'arena') {
      // the gallery walks to the Arena's door and emits 'through' when it gets there
      if (!hasWebGL) arena.open(arenaSlug)
      gallery.playIntro(2.8, wing)
      return
    }
    // a link to a work in the hall (/#slug) goes straight to it
    const linked = projects.findIndex((p) => `#${p.slug}` === location.hash)
    if (hasWebGL && linked >= 0) {
      history.replaceState(null, '', location.pathname)
      gallery.playIntroTo(linked)
      return
    }
    gallery.playIntro(2.8, wing)
    setTimeout(
      () => {
        if (!hasWebGL) return
        gallery.setInteractive(true)
        hud.setVisible(true)
      },
      reducedMotion ? 300 : 2600,
    )
  }
}

boot()
