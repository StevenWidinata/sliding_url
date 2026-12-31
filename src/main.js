import * as THREE from 'three'
import './styles/fonts.css'
import './styles/base.css'
import './styles/hud.css'
import './styles/detail.css'
import './styles/intro.css'
import './styles/search.css'
import './styles/arena.css'
import './styles/toolbox.css'
import { projects, allWorks, arenaWorks, toolboxWorks, competitions, WINGS } from './projects.js'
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
import { createToolbox } from './toolbox.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const lowPower = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
let hasWebGL = webglAvailable()

const theme = createTheme()

const manager = new THREE.LoadingManager()
const audio = createAudio()
const enterHooks = [() => audio.start()]
let entered = false // has been in, so there's sound to mute
let inside = false // past the entrance now
let enter = () => {}
// the wing doors in the foyer become clickable once the entrance is ready
let introReady = false
let foyerTarget = null
let warmRooms = () => {} // builds the other rooms while the visitor stands in the foyer
// the rooms besides the hall, and what's in them. A link into one (/#arena, /#arena/slug, or just its
// work's /#slug) makes Enter go there.
const ROOMS = { arena: arenaWorks, toolbox: toolboxWorks }
/** What the address points at: { room, slug }, each null when it doesn't. */
function readHash() {
  const [first, second] = location.hash.slice(1).split('/')
  const slug = first in ROOMS ? second : first
  const room = Object.keys(ROOMS).find((id) => id === first || ROOMS[id].some((p) => p.slug === slug)) || null
  return { room, slug: room && ROOMS[room].some((p) => p.slug === slug) ? slug : null }
}
const linkedRoom = readHash().room
const intro = createIntro({
  manager,
  count: allWorks.length,
  wings: WINGS,
  linked: WINGS.find((w) => w.id === linkedRoom) || null,
  reducedMotion,
  onEnter: (wing) => enter(wing),
  onReady: () => {
    introReady = true
    foyerTarget?.setFoyerPickable(true)
    warmRooms()
    // phones want the sound set up inside the tap itself
    if (matchMedia('(pointer: fine)').matches) (window.requestIdleCallback || setTimeout)(() => audio.prepare(), { timeout: 1200 })
  },
})

/** Stand-in used when WebGL is unavailable: the Index grid becomes the whole site. */
function galleryStub() {
  return {
    current: -1,
    interactive: true,
    on() {},
    toFoyer: async () => {},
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

/** Let the entrance reach the screen before the long work of building the rooms (a hidden tab never paints). */
const painted = () =>
  Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r)))),
    new Promise((r) => setTimeout(r, 300)),
  ])

/** The 3D hall, or its stand-in when WebGL is missing or won't start (a blocked driver, too many tabs). */
function openGallery() {
  const container = document.getElementById('stage')
  if (hasWebGL) {
    try {
      return createGallery({ container, projects, works: allWorks, manager, reducedMotion, lowPower })
    } catch (err) {
      console.warn('The 3D gallery could not start; showing the index instead.', err)
      container.replaceChildren()
      hasWebGL = false
    }
  }
  return galleryStub()
}

async function boot() {
  // posters draw text with Archivo, so wait (briefly) for it
  await Promise.race([document.fonts.load('800 40px Archivo'), new Promise((r) => setTimeout(r, 2500))])
  await painted()

  const gallery = openGallery()
  gallery.setTheme(theme.current)
  foyerTarget = gallery
  if (introReady) gallery.setFoyerPickable(true)
  // a door goes into its wing; a work on the centerpiece goes into its wing and straight to it
  gallery.on('foyerPick', (wing, slug) => {
    if (slug) history.replaceState(null, '', wing in ROOMS ? `#${wing}/${slug}` : `#${slug}`)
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

  // the rooms of their own: the Arena's desktop and the Toolbox's vending machine (from their doors,
  // the HUD, the index or search)
  let index = null
  const roomOptions = (id) => ({
    reducedMotion,
    lowPower,
    sound: (kind) => audio.blip(kind),
    onOpen: () => gallery.setCovered?.(true, id), // it fills the screen, so the hall can stop drawing
    onClose: (leaving) => {
      if (leaving) return backToEntrance({ cut: true })
      if (!hasWebGL) return
      gallery.setCovered(false, id)
      if (Object.values(rooms).some((r) => r.isOpen)) return // straight on to the other room
      // back in the Studio: the first time, this is where the hall first shows
      gallery.reveal()
      if (index.isOpen) return
      gallery.setInteractive(true)
      hud.setVisible(true)
    },
  })
  /** Out of whichever room this is, to the foyer where the visit began. `cut`: a room still hides the view. */
  const backToEntrance = async ({ cut = false } = {}) => {
    inside = false
    gallery.setInteractive(false)
    hud.setVisible(false)
    await gallery.toFoyer({ cut })
    for (const id in ROOMS) gallery.setCovered?.(false, id)
    gallery.setFoyerPickable(true)
    intro.show()
    warmRooms() // whichever weren't built before the first visit
  }
  const rooms = {
    arena: createArena({ competitions, ...roomOptions('arena') }),
    toolbox: createToolbox({ works: toolboxWorks, wing: WINGS.find((w) => w.id === 'toolbox'), ...roomOptions('toolbox') }),
  }
  const roomOf = (slug) => Object.keys(rooms).find((id) => rooms[id].has(slug)) || null
  let roomSlug = null // the work to open when the walk through a room's door arrives
  const openRoom = async (id, slug = null) => {
    if (detail.isOpen) await detail.close()
    if (hasWebGL && index.isOpen) index.close()
    gallery.setInteractive(false)
    hud.setVisible(false)
    rooms[id].open(slug)
    for (const other in rooms) if (other !== id) rooms[other].close()
  }
  gallery.on('arrived', (pi) => detail.open(pi, { quick: true }))
  gallery.on('through', (wing) => {
    if (!rooms[wing]) return
    rooms[wing].open(roomSlug, { walked: !reducedMotion })
    roomSlug = null
  })

  // index grid + Ctrl+K search
  index = createIndexView({
    projects,
    competitions,
    toolboxWorks,
    gallery,
    hud,
    getDetail: () => detail,
    onRoom: (id, slug) => openRoom(id, slug),
    standalone: !hasWebGL,
  })
  const palette = createPalette({
    projects: allWorks,
    onPick: async (i) => {
      if (!inside) return
      const p = allWorks[i]
      const room = roomOf(p.slug)
      if (room) return openRoom(room, p.slug)
      for (const id in rooms) rooms[id].close()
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
    onClick: () => openRoom('arena'),
    order: 2,
  })
  addPill(hud.pills, {
    label: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 2h12a2 2 0 0 1 2 2v17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2zm1 3v9h6.5V5zm9 0v2h1.5V5zm0 4v2h1.5V9zM7 17v2h6.5v-2z" fill="currentColor"/></svg><span class="pill__text">Toolbox</span>`,
    title: 'Open the Toolbox: tools I built to help me work',
    onClick: () => openRoom('toolbox'),
    order: 3,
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
    order: 0,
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
    for (const id in rooms) rooms[id].setSites(s)
    refreshStatusText()
  })

  // light / dark
  const themePill = addPill(hud.pills, { label: '', onClick: () => theme.toggle(), order: 4 })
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
    order: 5,
  })
  soundPill.classList.add('pill--sound')
  const syncSound = (muted) => {
    soundPill.classList.toggle('is-muted', muted)
    soundPill.setAttribute('aria-label', muted ? 'Turn sound on (M)' : 'Mute sound (M)')
    soundPill.title = muted ? 'Turn sound on (M)' : 'Mute sound (M)'
  }
  syncSound(audio.muted)
  audio.onChange(syncSound)
  gallery.on('center', () => inside && audio.tick())
  gallery.on('mascot', () => audio.blip('pet'))
  detail.on('open', () => audio.chime(true))
  detail.on('close', () => audio.chime(false))
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return
    if (entered) audio.toggle()
  })

  // Esc in the hall goes back out to the entrance. The rooms answer their own Esc, and anything open
  // over the hall (a work, the index, search) takes the press first.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat) return
    if (inside && gallery.interactive && !detail.isOpen) backToEntrance()
  })

  // phones: tilt to look around (iOS asks permission on the Enter tap)
  if (hasWebGL) {
    const tilt = createTilt({ gallery, reducedMotion })
    enterHooks.push(() => tilt.request())
  }

  // the rooms behind the side doors, one after the other, so they open without a pause: each while the
  // pointer rests, when a short stutter can't be felt. Weak devices wait until a door is picked.
  let moved = 0
  window.addEventListener('pointermove', () => (moved = performance.now()), { passive: true })
  warmRooms = async () => {
    if (!hasWebGL || lowPower) return
    for (const id of linkedRoom === 'arena' ? ['arena', 'toolbox'] : ['toolbox', 'arena']) {
      do await new Promise((r) => setTimeout(r, 700))
      while (!inside && performance.now() - moved < 500)
      if (inside) return
      await rooms[id].prepare()
    }
  }
  if (introReady) warmRooms()

  gallery.setInteractive(false)
  hud.setVisible(false)
  if (hasWebGL) await gallery.prepare().catch(() => {}) // only a head start: the first frame compiles what's missing
  gallery.start()

  enter = (wing = null) => {
    entered = inside = true
    gallery.setFoyerPickable(false)
    enterHooks.forEach((fn) => fn())
    // a link into a room (or to one of its works) goes in through that room's door
    const link = readHash()
    if (link.room) {
      if (wing === null || wing === link.room) {
        wing = link.room
        roomSlug = link.slug
      } else history.replaceState(null, '', location.pathname) // chose another door instead
    }
    if (rooms[wing]) {
      // the gallery walks to the room's door and emits 'through' when it gets there
      if (!hasWebGL) rooms[wing].open(roomSlug)
      else rooms[wing].prepare() // if the foyer hadn't got to it yet
      // its tubes come on as you set off (once the sound has started)
      if (hasWebGL && wing === 'toolbox' && !reducedMotion) setTimeout(() => audio.blip('tubes'), 350)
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

  intro.booted({ scene: hasWebGL })
}

boot()
