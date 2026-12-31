// The Arena: the competition wing, laid out as the desktop of a computer with the gravity switched
// off (see arenaSky.js). Each competition is a pixel folder floating in the sky; opening it opens the
// project built for it: a loop of the live site beside the competition and links to the site and code.
// It's meant to be played with: folders lift their flaps under the pointer, everything that floats can
// be thrown, windows grow out of what opened them, lean toward the pointer, swing while dragged and
// fold back when closed. The Arena menu lists every project. Without WebGL the folders are drawn flat.
import { posterSrc, videoSrc } from './posters.js'
import { statusInfo, statusDot } from './status.js'
import { GITHUB_ICON, repoInfo } from './github.js'
import { createArenaSky } from './arenaSky.js'
import { WORD, layout, paintFolder, strokePath, toneOf } from './arenaArt.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

const ICONS = {
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  min: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10h8v2H4z"/></svg>',
  folder: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 2h6v2h8v10H1z" fill="var(--tone-back)"/><path d="M1 7h14v7H1z" fill="var(--tone)"/></svg>',
  arena: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h2v12H4zM6 4h2v8H6zM8 6h2v4H8zM10 7h2v2h-2z"/></svg>',
}

const toneVars = (i) => {
  const t = toneOf(i)
  return `--tone:${t.front};--tone-back:${t.back};--tone-hi:${t.hi};--tone-ink:${t.ink}`
}

export function createArena({ competitions, reducedMotion, lowPower = false, sound = () => {}, onOpen = () => {}, onClose = () => {} }) {
  const works = competitions.flatMap((c) => c.works)
  const folderOf = (slug) => competitions.findIndex((c) => c.works.some((p) => p.slug === slug))
  const phone = matchMedia('(max-width: 720px)')
  const fine = matchMedia('(pointer: fine)').matches && !reducedMotion
  const saveData = navigator.connection && navigator.connection.saveData
  const playVideo = !reducedMotion && !saveData

  const root = document.createElement('section')
  root.className = 'arena'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'arena-title')
  root.hidden = true
  root.innerHTML = `
    <h2 class="sr-only" id="arena-title">The Arena: projects built for competitions</h2>
    <div class="arena__screen">
      <div class="arena__desk">
        <div class="arena__hero">
          <p class="arena__lede">What I built to win something</p>
          <p class="arena__note">Open a folder to see the project. Everything else that floats, you can throw.</p>
        </div>
        <ul class="arena__icons" aria-label="Competitions">
          ${competitions
            .map(
              (c, i) => `<li><button class="arena__icon" type="button" data-folder="${i}" tabindex="${i ? -1 : 0}" style="${toneVars(i)}" aria-label="${esc(c.name)}, ${esc(c.works.map((p) => p.title).join(', '))}">
                <span class="arena__label"><strong translate="no">${esc(c.name)}</strong><span translate="no">${c.works.length === 1 ? esc(c.works[0].title) : count(c.works.length, 'project')}</span></span>
              </button></li>`,
            )
            .join('')}
        </ul>
        <div class="arena__tag" aria-hidden="true" hidden><b></b><i></i><i></i><i></i><i></i></div>
        <div class="arena__windows"></div>
      </div>
      <div class="menu" id="arena-menu" role="menu" aria-label="Arena" hidden>
        ${competitions
          .map(
            (c, i) => `<div class="menu__group" role="group" aria-label="${esc(c.name)}" style="${toneVars(i)}">
              <p class="menu__label" aria-hidden="true">${esc(c.name)}</p>
              ${c.works
                .map(
                  (p) => `<button class="menu__item" type="button" role="menuitem" data-file="${p.slug}" tabindex="-1">
                    <img src="${posterSrc(p)}" alt="" width="48" height="30" loading="lazy" decoding="async" /><span translate="no">${esc(p.title)}</span>
                  </button>`,
                )
                .join('')}
            </div>`,
          )
          .join('')}
        <div class="menu__rule" role="separator"></div>
        <button class="menu__item" type="button" role="menuitem" data-desk tabindex="-1"><span>Show the desktop</span></button>
        <button class="menu__item" type="button" role="menuitem" data-leave tabindex="-1"><span>Back to the entrance</span></button>
      </div>
      <header class="arena__task">
        <button class="task__btn task__start" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="arena-menu">${ICONS.arena}<span>arena</span></button>
        <ul class="task__wins" aria-label="Open windows"></ul>
        <time class="task__clock"></time>
        <button class="task__btn task__leave" type="button" data-leave>Back to the entrance <kbd>Esc</kbd></button>
      </header>
    </div>
  `
  document.body.appendChild(root)
  const $ = (s) => root.querySelector(s)
  const desk = $('.arena__desk')
  const layer = $('.arena__windows')
  const tasks = $('.task__wins')
  const clock = $('.task__clock')
  const menu = $('.menu')
  const start = $('.task__start')
  const icons = [...root.querySelectorAll('.arena__icon')]
  const menuItems = [...menu.querySelectorAll('.menu__item')]
  $('.arena__screen').prepend($('.arena__task'), menu) // the bar is on top, and first for the keyboard too

  // ---------- the sky ----------
  const tag = $('.arena__tag')
  const hero = $('.arena__hero')
  /** Put a folder's button (and its name) over the folder. */
  function placeIcon(i, x, y, px, shown = 1) {
    const el = icons[i]
    el.style.setProperty('--px', `${px.toFixed(3)}px`)
    el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
    el.style.setProperty('--shown', shown.toFixed(2))
  }
  const placeText = (L) => (hero.style.top = `${Math.round(L.text)}px`)
  let sky // made on the first visit; null when WebGL isn't available
  function makeSky() {
    sky = createArenaSky({
      host: desk, folders: competitions, tag, reducedMotion, lowPower, sound,
      onPlace: placeIcon,
      onLayout: placeText,
    })
    if (!sky) flatDesk()
  }
  let prepared = null
  /** Build the 3D ahead of the visit. */
  const prepare = () =>
    (prepared ??= (async () => {
      if (sky === undefined) makeSky()
      await sky?.prepare()
    })().catch(() => {}))
  /** The same desk drawn flat. */
  function flatDesk() {
    desk.classList.add('is-flat')
    $('.arena__note').textContent = 'Open a folder to see the project.' // nothing to throw here
    hero.insertAdjacentHTML(
      'beforebegin',
      `<svg class="arena__word" viewBox="${-WORD.stroke / 2} ${-WORD.stroke / 2} ${WORD.w + WORD.stroke} ${WORD.h + WORD.stroke}" aria-hidden="true">${WORD.strokes.map((p) => `<path d="${strokePath(p)}"/>`).join('')}</svg>`,
    )
    const svg = $('.arena__word')
    icons.forEach((el, i) => {
      const cv = document.createElement('canvas')
      cv.width = 36 * 6
      cv.height = 30 * 6
      const img = new Image()
      const draw = () => paintFolder(cv.getContext('2d'), toneOf(i), 0, 0, 6, img)
      img.onload = draw
      img.src = posterSrc(competitions[i].works[0])
      draw()
      el.prepend(cv)
    })
    const place = () => {
      const L = layout(desk.clientWidth, desk.clientHeight, icons.length)
      Object.assign(svg.style, { width: `${L.word.w}px`, left: `${L.word.x - L.word.w / 2}px`, top: `${L.word.y - L.word.h / 2}px` })
      placeText(L)
      L.folders.forEach((f, i) => placeIcon(i, f.x, f.y, L.px))
    }
    new ResizeObserver(place).observe(desk)
  }
  /** Folders stand open while a window of theirs is on the desk. */
  function syncFolders() {
    competitions.forEach((c, i) => sky?.setOpen(i, wins.has(`folder-${i}`) || c.works.some((p) => wins.has(`file-${p.slug}`))))
  }

  // a folder is a button first (click, Enter), but it can also be dragged and thrown
  let thrown = false
  icons.forEach((el, i) => {
    el.addEventListener('pointerdown', (e) => {
      thrown = false
      if (e.button === 0) sky?.holdFolder(i, e, el, (moved) => (thrown = moved))
    })
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      const r = el.getBoundingClientRect()
      sky?.hover(i, true, ((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
    })
    el.addEventListener('pointerleave', () => sky?.hover(i, false))
    el.addEventListener('focus', () => el.matches(':focus-visible') && sky?.hover(i, true))
    el.addEventListener('blur', () => sky?.hover(i, false))
  })

  let isOpen = false
  let sites
  let lastFocus = null
  let clockTimer = 0
  let z = 1
  let opened = 0 // windows opened this visit, for the cascade
  const wins = new Map() // key → { el, task, opener, x, y, min, held, video }

  const tick = () => {
    const now = new Date()
    clock.dateTime = now.toISOString()
    clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  // ---------- the Arena menu ----------
  const menuOpen = () => !menu.hidden
  function openMenu() {
    menu.hidden = false
    start.setAttribute('aria-expanded', 'true')
    sound('click')
    menuItems[0].focus({ preventScroll: true })
  }
  function closeMenu(refocus = true) {
    if (menu.hidden) return
    menu.hidden = true
    start.setAttribute('aria-expanded', 'false')
    if (refocus) start.focus({ preventScroll: true })
  }

  // ---------- windows ----------
  const front = () => [...wins.values()].filter((w) => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]

  /** The address follows the window in front, so a copied link opens the same file: /#arena/slug. */
  function syncHash() {
    if (!isOpen) return
    const key = front()?.el.dataset.key || ''
    const hash = key.startsWith('file-') ? `#arena/${key.slice(5)}` : '#arena'
    if (location.hash !== hash) history.replaceState(null, '', hash)
  }

  function syncTasks() {
    const top = front()
    for (const w of wins.values()) {
      const on = w === top
      w.el.classList.toggle('is-front', on)
      w.task.querySelector('button').setAttribute('aria-pressed', String(on))
      w.task.classList.toggle('is-min', w.min)
    }
    syncHash()
    syncFolders()
  }

  function raise(w) {
    w.el.style.zIndex = ++z
    syncTasks()
  }

  function place(w, x, y) {
    const d = layer.getBoundingClientRect()
    // keep the title bar on the desk so a window can always be dragged back
    w.x = clamp(x, Math.min(0, d.width - w.el.offsetWidth), Math.max(0, d.width - 120))
    w.y = clamp(y, 0, Math.max(0, d.height - 48))
    w.el.style.translate = `${Math.round(w.x)}px ${Math.round(w.y)}px`
  }

  /** Point the window's grow/fold at a spot on screen (an icon, a file, a taskbar button). */
  function growFrom(w, from) {
    if (!from || !document.body.contains(from) || !from.offsetParent) return (w.el.style.transformOrigin = '50% 0')
    // measured without the window's own transforms: the desk's corner, plus where the window sits on it
    const a = from.getBoundingClientRect()
    const d = layer.getBoundingClientRect()
    const left = d.left + w.el.offsetLeft + (phone.matches ? 0 : w.x)
    const top = d.top + w.el.offsetTop + (phone.matches ? 0 : w.y)
    w.el.style.transformOrigin = `${a.left + a.width / 2 - left}px ${a.top + a.height / 2 - top}px`
  }

  /** Once a window has grown in, it leans and swings around its own middle, not the icon it came from. */
  function settle(w) {
    setTimeout(() => {
      if (wins.get(w.el.dataset.key) === w && !w.min) w.el.style.transformOrigin = '50% 40%'
    }, reducedMotion ? 0 : 460)
  }

  /** A window that opens low on the desk gets shorter, so its bottom never hides under the taskbar. */
  function fit(w) {
    w.el.style.maxHeight = phone.matches ? '' : `${Math.max(240, layer.clientHeight - w.y - 24)}px`
  }

  function tilt(el, x = 0, y = 0) {
    el.style.setProperty('--ty', `${x.toFixed(2)}deg`)
    el.style.setProperty('--tx', `${y.toFixed(2)}deg`)
  }

  function video(w, play) {
    if (!w.video) return
    if (play && playVideo && !w.held) w.video.play().catch(() => {})
    else w.video.pause()
    const btn = w.el.querySelector('.sheet__play')
    if (btn) {
      const on = play && !w.held
      btn.innerHTML = on ? ICONS.pause : ICONS.play
      btn.setAttribute('aria-label', on ? 'Pause the recording' : 'Play the recording')
    }
  }

  function focusIn(w) {
    if (!wins.has(w.el.dataset.key)) return
    const target = w.el.querySelector('.win__body a, .win__body button') || w.el.querySelector('.win__close')
    target.focus({ preventScroll: true })
  }

  /** Open (or bring back) a window; `body` fills it, `path` is its place on the desk. */
  function openWindow(key, { kind, tone, label, path, body, opener, at }) {
    const had = wins.get(key)
    if (had) {
      if (had.min) restore(had)
      else raise(had)
      focusIn(had)
      return had
    }
    const id = `win-${key.replace(/\W/g, '-')}`
    const el = document.createElement('div')
    el.className = `win win--${kind}`
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-labelledby', `${id}-title`)
    el.dataset.key = key
    el.style.cssText = toneVars(tone)
    el.innerHTML = `
      <div class="win__bar">
        <span class="win__glyph">${ICONS.folder}</span>
        <p class="win__path" id="${id}-title">${path}</p>
        <button class="win__btn win__min" type="button" aria-label="Minimise ${esc(label)}">${ICONS.min}</button>
        <button class="win__btn win__close" type="button" aria-label="Close ${esc(label)}">${ICONS.close}</button>
      </div>
      <div class="win__body">${body}</div>
    `
    const task = document.createElement('li')
    task.style.cssText = toneVars(tone)
    task.innerHTML = `<button class="task__btn task__win" type="button" data-task="${esc(key)}">${ICONS.folder}<span translate="no">${esc(label)}</span></button>`
    tasks.appendChild(task)
    layer.appendChild(el)
    const w = { el, task, opener, x: 0, y: 0, min: false, held: false, video: el.querySelector('video') }
    wins.set(key, w)
    const d = layer.getBoundingClientRect()
    const step = phone.matches ? 0 : (opened++ % 6) * 28
    const base = at(d, { width: el.offsetWidth, height: el.offsetHeight })
    place(w, base.x + step, base.y + step)
    fit(w)
    raise(w)
    growFrom(w, opener)
    el.getBoundingClientRect() // start from the closed state
    el.classList.add('is-in')
    settle(w)
    sound('open')
    video(w, true)
    setTimeout(() => focusIn(w), reducedMotion ? 0 : 80)
    renderStatus()
    return w
  }

  function closeWindow(key) {
    const w = wins.get(key)
    if (!w) return
    wins.delete(key)
    video(w, false)
    w.task.remove()
    tilt(w.el)
    growFrom(w, w.opener)
    w.el.classList.remove('is-in')
    w.el.classList.add('is-gone')
    sound('close')
    setTimeout(() => w.el.remove(), reducedMotion ? 0 : 280)
    syncTasks()
    const next = front()
    const back = w.opener && document.body.contains(w.opener) && w.opener.offsetParent ? w.opener : next ? next.el.querySelector('.win__close') : icons[0]
    back.focus({ preventScroll: true })
  }

  function minimise(w, refocus = true) {
    if (w.min) return
    w.min = true
    video(w, false)
    tilt(w.el)
    growFrom(w, w.task)
    w.el.classList.add('is-min')
    sound('min')
    syncTasks()
    if (refocus) w.task.querySelector('button').focus({ preventScroll: true })
  }

  function restore(w) {
    w.min = false
    growFrom(w, w.task)
    w.el.classList.remove('is-min')
    settle(w)
    sound('open')
    raise(w)
    video(w, true)
  }

  // ---------- folders and files ----------
  function openFolder(fi, opener) {
    const c = competitions[fi]
    if (c.works.length === 1) return openFile(c.works[0].slug, opener) // nothing to choose from
    return openWindow(`folder-${fi}`, {
      kind: 'folder',
      tone: fi,
      label: c.name,
      opener,
      path: `<span class="win__root">arena</span><span class="win__sep" aria-hidden="true">/</span><strong translate="no">${esc(c.name)}</strong>`,
      at: (d, r) => (phone.matches ? { x: 0, y: 0 } : { x: (d.width - r.width) / 2, y: (d.height - r.height) / 2 }),
      body: `<p class="win__status">${count(c.works.length, 'file')}</p>
        <ul class="files">${c.works
          .map(
            (p, k) => `<li style="--i:${k}"><button class="file" type="button" data-file="${p.slug}">
              <span class="file__thumb"><img src="${posterSrc(p)}" alt="" width="320" height="200" loading="lazy" decoding="async" /></span>
              <span class="file__name" translate="no">${esc(p.title)}</span>
              <span class="file__meta">${esc(p.kicker)}</span>
            </button></li>`,
          )
          .join('')}</ul>`,
    })
  }

  function openFile(slug, opener) {
    const p = works.find((w) => w.slug === slug)
    if (!p) return
    const fi = folderOf(slug)
    const repo = repoInfo(p)
    const vid = p.url && playVideo ? videoSrc(p) : null
    return openWindow(`file-${slug}`, {
      kind: 'file',
      tone: fi,
      label: p.title,
      opener,
      path: `<span class="win__root">arena</span><span class="win__sep" aria-hidden="true">/</span>${competitions[fi].works.length > 1 ? `<button class="win__crumb" type="button" data-folder="${fi}" translate="no">${esc(p.competition)}</button>` : `<span translate="no">${esc(p.competition)}</span>`}<span class="win__sep" aria-hidden="true">/</span><strong translate="no">${esc(p.title)}</strong>`,
      at: (d, r) => (phone.matches ? { x: 0, y: 0 } : { x: (d.width - r.width) / 2, y: Math.max(16, (d.height - r.height) / 2 - 12) }),
      body: `
        <div class="sheet__side"><div class="sheet__screen">
          ${
            vid
              ? `<video src="${vid}" poster="${posterSrc(p)}" width="1280" height="800" muted loop playsinline preload="metadata" aria-label="${esc(p.title)}, a recording of the live site"></video>
                 <button class="sheet__play" type="button" aria-label="Pause the recording">${ICONS.pause}</button>`
              : `<img src="${posterSrc(p)}" alt="${esc(p.title)}, the live site" width="1280" height="800" decoding="async" />`
          }
        </div>
        <dl class="sheet__facts">
            <div><dt>Competition</dt><dd translate="no">${esc(p.competition)}</dd></div>
            <div><dt>Site</dt><dd class="sheet__status" data-status="${p.slug}"></dd></div>
          </dl></div>
        <div class="sheet__text">
          <h3 class="sheet__title" translate="no">${esc(p.title)}</h3>
          <p class="sheet__kicker">${esc(p.kicker)}</p>
          <p class="sheet__desc">${esc(p.description)}</p>
          <p class="sheet__tech">${p.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
          <p class="sheet__actions">
            ${p.url ? `<a class="sheet__btn sheet__btn--main" href="${p.url}" target="_blank" rel="noopener">Visit site</a>` : ''}
            ${repo ? `<a class="sheet__btn" href="${repo.url}" target="_blank" rel="noopener">${GITHUB_ICON}View code${repo.team ? ' (team repo)' : ''}</a>` : ''}
          </p>
        </div>`,
    })
  }

  function renderStatus() {
    root.querySelectorAll('[data-status]').forEach((el) => {
      const info = statusInfo(works.find((w) => w.slug === el.dataset.status), sites)
      el.innerHTML = `${statusDot(info.state)}<span>${info.label}</span>`
    })
  }

  // ---------- open / close the Arena ----------
  /** Show the desktop (the screen powers on); with a slug, that project's folder and file open on it. */
  function open(slug = null) {
    const first = !isOpen
    if (first) {
      isOpen = true
      lastFocus = document.activeElement
      root.hidden = false
      document.documentElement.classList.add('arena-open')
      tick()
      clockTimer = setInterval(tick, 15000)
      root.getBoundingClientRect()
      root.classList.add('is-open')
      if (sky === undefined) makeSky()
      sky?.start()
      onOpen()
      if (!reducedMotion) {
        root.classList.add('is-booting')
        setTimeout(() => root.classList.remove('is-booting'), 2000)
      }
      sound('boot')
      syncHash()
    }
    const fi = slug ? folderOf(slug) : -1
    const go = () => {
      if (fi >= 0) {
        openFile(slug, icons[fi])
      } else if (first) icons[0].focus({ preventScroll: true })
    }
    // let the folders arrive before a window opens out of one
    if (first && !reducedMotion) setTimeout(() => isOpen && go(), fi >= 0 ? 1500 : 520)
    else go()
  }

  /** `leaving`: the visitor walked out, rather than on to another room or a work in the hall. */
  function close({ leaving = false } = {}) {
    if (!isOpen) return
    isOpen = false
    closeMenu(false)
    clearInterval(clockTimer)
    root.classList.remove('is-open', 'is-booting')
    document.documentElement.classList.remove('arena-open')
    for (const key of [...wins.keys()]) {
      const w = wins.get(key)
      video(w, false)
      w.el.remove()
      w.task.remove()
      wins.delete(key)
    }
    opened = 0
    syncFolders()
    if (location.hash.startsWith('#arena')) history.replaceState(null, '', location.pathname)
    setTimeout(() => {
      if (isOpen) return
      root.hidden = true
      sky?.stop()
    }, reducedMotion ? 0 : 450)
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus?.({ preventScroll: true })
    onClose(leaving)
  }

  // ---------- input ----------
  root.addEventListener('click', (e) => {
    if (e.target.closest('.task__start')) return menuOpen() ? closeMenu() : openMenu()
    const fromMenu = e.target.closest('.menu')
    if (menuOpen()) closeMenu(false)
    if (e.target.closest('[data-leave]')) return close({ leaving: true })
    if (e.target.closest('[data-desk]')) {
      ;[...wins.values()].filter((w) => !w.min).forEach((w) => minimise(w, false))
      icons[0].focus({ preventScroll: true })
      return
    }
    const folder = e.target.closest('[data-folder]')
    if (folder && thrown && icons.includes(folder)) return (thrown = false) // that was a throw, not a click
    if (folder) return openFolder(+folder.dataset.folder, folder)
    const file = e.target.closest('[data-file]')
    if (file) return openFile(file.dataset.file, fromMenu ? start : file)
    const winEl = e.target.closest('.win')
    if (e.target.closest('.win__close')) return closeWindow(winEl.dataset.key)
    if (e.target.closest('.win__min')) return minimise(wins.get(winEl.dataset.key))
    if (e.target.closest('.sheet__play')) {
      const w = wins.get(winEl.dataset.key)
      w.held = !w.held
      sound('click')
      return video(w, true)
    }
    const task = e.target.closest('[data-task]')
    if (task) {
      const w = wins.get(task.dataset.task)
      if (w.min) restore(w)
      else if (w === front()) return minimise(w)
      else raise(w)
      return focusIn(w)
    }
  })

  // drag a window by its title bar (not on phones, where windows are sheets); it swings as it moves
  let drag = null
  let tilted = null
  let still = 0
  root.addEventListener('pointerdown', (e) => {
    if (menuOpen() && !e.target.closest('.menu, .task__start')) closeMenu(false)
    const el = e.target.closest('.win')
    if (!el) return
    const w = wins.get(el.dataset.key)
    if (!w) return
    if (w !== front()) raise(w)
    if (phone.matches || e.button > 0 || !e.target.closest('.win__bar') || e.target.closest('button')) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    el.classList.add('is-dragging')
    drag = { w, id: e.pointerId, dx: e.clientX - w.x, dy: e.clientY - w.y }
  })
  root.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      place(drag.w, e.clientX - drag.dx, e.clientY - drag.dy)
      if (fine) {
        tilt(drag.w.el, clamp(e.movementX * 0.9, -12, 12), clamp(-e.movementY * 0.7, -9, 9))
        clearTimeout(still)
        still = setTimeout(() => drag && tilt(drag.w.el), 90)
      }
      return
    }
    if (!fine) return
    // windows lean a little toward the pointer
    const el = e.target.closest('.win.is-in:not(.is-min)')
    if (tilted && tilted !== el) tilt(tilted)
    tilted = el
    if (!el) return
    const r = el.getBoundingClientRect()
    tilt(el, ((e.clientX - r.left) / r.width - 0.5) * 5, -((e.clientY - r.top) / r.height - 0.5) * 4)
  })
  root.addEventListener('pointerleave', () => tilted && tilt(tilted))
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    drag.w.el.classList.remove('is-dragging')
    tilt(drag.w.el)
    drag = null
  }
  root.addEventListener('pointerup', endDrag)
  root.addEventListener('pointercancel', endDrag)
  // keep windows on the desk when the screen changes size
  window.addEventListener('resize', () => {
    if (isOpen) for (const w of wins.values()) place(w, w.x, w.y), fit(w)
  })

  root.addEventListener('focusin', (e) => {
    const el = e.target.closest('.win')
    const w = el && wins.get(el.dataset.key)
    if (w && w !== front() && !w.min) raise(w)
    if (menuOpen() && !e.target.closest('.menu, .task__start')) closeMenu(false)
  })

  // on the window, so keys work even before the focus has moved onto the desk
  window.addEventListener(
    'keydown',
    (e) => {
      if (!isOpen || document.querySelector('.palette.is-open')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        // the menu closes first, then the window in front; with none left, leave the Arena
        if (menuOpen()) return closeMenu()
        const w = front()
        if (w) closeWindow(w.el.dataset.key)
        else close({ leaving: true })
        return
      }
      const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
      // arrow keys move through the menu, and between the folders on the desk
      const inMenu = menuItems.indexOf(document.activeElement)
      if (inMenu >= 0 && (move || e.key === 'Home' || e.key === 'End')) {
        e.preventDefault()
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? menuItems.length - 1 : (inMenu + move + menuItems.length) % menuItems.length
        menuItems[to].focus()
        return
      }
      const at = icons.indexOf(document.activeElement)
      if (at >= 0 && (move || e.key === 'Home' || e.key === 'End')) {
        e.preventDefault()
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? icons.length - 1 : clamp(at + move, 0, icons.length - 1)
        icons.forEach((b, i) => (b.tabIndex = i === to ? 0 : -1))
        icons[to].focus()
        return
      }
      if (e.key !== 'Tab') return
      if (menuOpen()) return closeMenu(false)
      // keep the focus inside the desktop while it's up
      const items = [...root.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent !== null && el.tabIndex >= 0 && !el.closest('.is-min, .is-gone'))
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      } else if (!root.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      }
    },
    true,
  )

  return {
    open,
    prepare,
    close,
    has: (slug) => works.some((p) => p.slug === slug),
    get isOpen() {
      return isOpen
    },
    setSites(s) {
      sites = s
      renderStatus()
    },
  }
}
