// The Arena: the competition wing, laid out as a lab computer's desktop instead of a hall. Each
// competition is a manila folder on the desktop; inside it, each project built for it is a file.
// Opening a file plays a loop of the live site beside the project, the competition it was made
// for, and links to the site and the code. Windows drag by their title bar, minimise to the
// taskbar, and grow out of whatever opened them.
import { posterSrc, videoSrc } from './posters.js'
import { statusInfo, statusDot } from './status.js'
import { GITHUB_ICON, repoInfo } from './github.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

const ICONS = {
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  min: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 11h8"/></svg>',
  folder: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5c0-.6.4-1 1-1h3l1.5 1.5H13c.6 0 1 .4 1 1V12c0 .6-.4 1-1 1H3c-.6 0-1-.4-1-1z"/></svg>',
  file: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h5l3 3v8.5c0 .3-.2.5-.5.5h-7a.5.5 0 0 1-.5-.5v-11c0-.3.2-.5.5-.5zM9 2v3h3"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5v9M10.5 3.5v9"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z"/></svg>',
  desk: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="8" rx="1"/><path d="M6 13.5h4M8 11v2.5"/></svg>',
}

/** A manila folder with the first file's screenshot sticking out of it. */
const folderIcon = (c) => `<span class="fold" aria-hidden="true">
  <span class="fold__back"></span>
  <img class="fold__paper" src="${posterSrc(c.works[0])}" alt="" width="56" height="35" decoding="async" />
  <span class="fold__front"></span>
</span>`

export function createArena({ competitions, reducedMotion, onClose = () => {} }) {
  const works = competitions.flatMap((c) => c.works)
  const folderOf = (slug) => competitions.findIndex((c) => c.works.some((p) => p.slug === slug))
  const phone = matchMedia('(max-width: 720px)')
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
    <div class="arena__desk">
      <div class="arena__paper" aria-hidden="true">
        <p class="arena__mark">Arena</p>
      </div>
      <p class="arena__note">Built for competitions. Each folder is a competition, and the files inside are what I built for it.</p>
      <ul class="arena__icons" aria-label="Competitions">
        ${competitions
          .map(
            (c, i) => `<li><button class="arena__icon" type="button" data-folder="${i}" tabindex="${i ? -1 : 0}" aria-label="${esc(c.name)}, ${count(c.works.length, 'project')}">
              ${folderIcon(c)}
              <span class="arena__label" translate="no">${esc(c.name)}</span>
            </button></li>`,
          )
          .join('')}
      </ul>
      <div class="arena__windows"></div>
    </div>
    <footer class="arena__task">
      <button class="task__desk" type="button" title="Show the desktop">${ICONS.desk}<span>Arena</span></button>
      <ul class="task__wins" aria-label="Open windows"></ul>
      <time class="task__clock"></time>
      <button class="task__leave" type="button">Back to the Studio <kbd>Esc</kbd></button>
    </footer>
  `
  document.body.appendChild(root)
  const $ = (s) => root.querySelector(s)
  const desk = $('.arena__desk')
  const layer = $('.arena__windows')
  const tasks = $('.task__wins')
  const clock = $('.task__clock')
  const icons = [...root.querySelectorAll('.arena__icon')]

  let isOpen = false
  let sites
  let lastFocus = null
  let clockTimer = 0
  let z = 1
  let opened = 0 // windows opened this visit, for the cascade
  const wins = new Map() // key → { el, task, opener, x, y, min, video }

  const tick = () => {
    const now = new Date()
    clock.dateTime = now.toISOString()
    clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  // ---------- windows ----------
  const front = () => [...wins.values()].filter((w) => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]

  /** The address follows the window in front, so a copied link opens the same file: /#arena/slug. */
  function syncHash() {
    if (!isOpen) return
    const top = front()
    const key = top?.el.dataset.key || ''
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
  }

  function raise(w) {
    w.el.style.zIndex = ++z
    syncTasks()
  }

  function place(w, x, y) {
    const d = desk.getBoundingClientRect()
    // keep the title bar on the desk so a window can always be dragged back
    w.x = clamp(x, Math.min(0, d.width - w.el.offsetWidth), Math.max(0, d.width - 120))
    w.y = clamp(y, 0, Math.max(0, d.height - 48))
    w.el.style.translate = `${Math.round(w.x)}px ${Math.round(w.y)}px`
  }

  /** Point the window's grow/shrink at a spot on screen (an icon, a file, a taskbar button). */
  function growFrom(w, from) {
    if (!from || !document.body.contains(from) || !from.offsetParent) return (w.el.style.transformOrigin = '50% 0')
    // measured without the window's own scale: the desk's corner, plus where the window sits on it
    const a = from.getBoundingClientRect()
    const d = desk.getBoundingClientRect()
    const left = d.left + w.el.offsetLeft + (phone.matches ? 0 : w.x)
    const top = d.top + w.el.offsetTop + (phone.matches ? 0 : w.y)
    w.el.style.transformOrigin = `${a.left + a.width / 2 - left}px ${a.top + a.height / 2 - top}px`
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
    const target = w.el.querySelector('.win__body a, .win__body button') || w.el.querySelector('.win__close')
    target.focus({ preventScroll: true })
  }

  /** Open (or bring back) a window; `body` fills it, `path` is its place on the desk. */
  function openWindow(key, { kind, label, path, body, opener, at }) {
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
    el.innerHTML = `
      <div class="win__bar">
        <p class="win__path" id="${id}-title">${path}</p>
        <button class="win__btn win__min" type="button" aria-label="Minimise ${esc(label)}">${ICONS.min}</button>
        <button class="win__btn win__close" type="button" aria-label="Close ${esc(label)}">${ICONS.close}</button>
      </div>
      <div class="win__body">${body}</div>
    `
    const task = document.createElement('li')
    task.innerHTML = `<button class="task__win" type="button" data-task="${esc(key)}">${kind === 'folder' ? ICONS.folder : ICONS.file}<span>${esc(label)}</span></button>`
    tasks.appendChild(task)
    layer.appendChild(el)
    const w = { el, task, opener, x: 0, y: 0, min: false, video: el.querySelector('video') }
    wins.set(key, w)
    const d = desk.getBoundingClientRect()
    const step = (opened++ % 6) * 28
    const base = at(d, { width: el.offsetWidth, height: el.offsetHeight })
    place(w, base.x + step, base.y + step)
    raise(w)
    growFrom(w, opener)
    el.getBoundingClientRect() // start from the closed state
    el.classList.add('is-in')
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
    growFrom(w, w.opener)
    w.el.classList.remove('is-in')
    w.el.classList.add('is-gone')
    setTimeout(() => w.el.remove(), reducedMotion ? 0 : 220)
    syncTasks()
    const next = front()
    const back = w.opener && document.body.contains(w.opener) && w.opener.offsetParent ? w.opener : next ? next.el.querySelector('.win__close') : icons[0]
    back.focus({ preventScroll: true })
  }

  function minimise(w) {
    if (w.min) return
    w.min = true
    video(w, false)
    growFrom(w, w.task)
    w.el.classList.add('is-min')
    syncTasks()
    w.task.querySelector('button').focus({ preventScroll: true })
  }

  function restore(w) {
    w.min = false
    growFrom(w, w.task)
    w.el.classList.remove('is-min')
    raise(w)
    video(w, true)
  }

  // ---------- folders and files ----------
  function openFolder(fi, opener) {
    const c = competitions[fi]
    return openWindow(`folder-${fi}`, {
      kind: 'folder',
      label: c.name,
      opener,
      path: `<span>Arena</span><span class="win__sep" aria-hidden="true">/</span><strong translate="no">${esc(c.name)}</strong><span class="win__count">${count(c.works.length, 'file')}</span>`,
      at: () => ({ x: phone.matches ? 0 : 168, y: phone.matches ? 0 : 24 }),
      body: `<ul class="files">${c.works
        .map(
          (p) => `<li><button class="file" type="button" data-file="${p.slug}">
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
      label: p.title,
      opener,
      path: `<span>Arena</span><span class="win__sep" aria-hidden="true">/</span><button class="win__crumb" type="button" data-folder="${fi}" translate="no">${esc(p.competition)}</button><span class="win__sep" aria-hidden="true">/</span><strong translate="no">${esc(p.title)}</strong>`,
      at: (d, r) => (phone.matches ? { x: 0, y: 0 } : { x: Math.max(24, Math.min(d.width * 0.4, d.width - r.width - 32)), y: 48 }),
      body: `
        <div class="sheet__screen">
          ${
            vid
              ? `<video src="${vid}" poster="${posterSrc(p)}" width="1280" height="800" muted loop playsinline preload="metadata" aria-label="${esc(p.title)}, a recording of the live site"></video>
                 <button class="sheet__play" type="button" aria-label="Pause the recording">${ICONS.pause}</button>`
              : `<img src="${posterSrc(p)}" alt="${esc(p.title)}, the live site" width="1280" height="800" decoding="async" />`
          }
        </div>
        <div class="sheet__text">
          <dl class="sheet__facts">
            <div><dt>Project</dt><dd>${esc(p.title)}</dd></div>
            <div><dt>Competition</dt><dd>${esc(p.competition)}</dd></div>
            <div><dt>Site</dt><dd class="sheet__status" data-status="${p.slug}"></dd></div>
          </dl>
          <p class="sheet__desc">${esc(p.description)}</p>
          <p class="sheet__tech">${p.tech.map(esc).join(', ')}</p>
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
  /** Show the desktop; with a slug, that project's folder and file open on it. */
  function open(slug = null) {
    if (!isOpen) {
      isOpen = true
      lastFocus = document.activeElement
      root.hidden = false
      document.documentElement.classList.add('arena-open')
      tick()
      clockTimer = setInterval(tick, 15000)
      root.getBoundingClientRect()
      root.classList.add('is-open')
      for (const w of wins.values()) if (!w.min) video(w, true)
      syncHash()
    }
    const fi = slug ? folderOf(slug) : -1
    if (fi >= 0) {
      const folder = openFolder(fi, icons[fi])
      openFile(slug, folder.el.querySelector(`[data-file="${slug}"]`))
    } else {
      setTimeout(() => icons[0].focus({ preventScroll: true }), reducedMotion ? 0 : 60)
    }
  }

  function close() {
    if (!isOpen) return
    isOpen = false
    clearInterval(clockTimer)
    root.classList.remove('is-open')
    document.documentElement.classList.remove('arena-open')
    for (const key of [...wins.keys()]) {
      const w = wins.get(key)
      video(w, false)
      w.el.remove()
      w.task.remove()
      wins.delete(key)
    }
    opened = 0
    if (location.hash.startsWith('#arena')) history.replaceState(null, '', location.pathname)
    setTimeout(() => !isOpen && (root.hidden = true), reducedMotion ? 0 : 450)
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus?.({ preventScroll: true })
    onClose()
  }

  // ---------- input ----------
  root.addEventListener('click', (e) => {
    const folder = e.target.closest('[data-folder]')
    if (folder) return openFolder(+folder.dataset.folder, folder)
    const file = e.target.closest('[data-file]')
    if (file) return openFile(file.dataset.file, file)
    const winEl = e.target.closest('.win')
    if (e.target.closest('.win__close')) return closeWindow(winEl.dataset.key)
    if (e.target.closest('.win__min')) return minimise(wins.get(winEl.dataset.key))
    const task = e.target.closest('[data-task]')
    if (task) {
      const w = wins.get(task.dataset.task)
      if (w.min) restore(w)
      else if (w === front()) return minimise(w)
      else raise(w)
      return focusIn(w)
    }
    if (e.target.closest('.task__desk')) {
      const open = [...wins.values()].filter((w) => !w.min)
      if (open.length) open.forEach(minimise)
      icons[0].focus({ preventScroll: true })
      return
    }
    if (e.target.closest('.task__leave')) return close()
    if (e.target.closest('.sheet__play')) {
      const w = wins.get(winEl.dataset.key)
      w.held = !w.held
      return video(w, true)
    }
  })

  // drag a window by its title bar (not on phones, where windows are sheets)
  let drag = null
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.win')
    if (!el) return
    const w = wins.get(el.dataset.key)
    if (w !== front()) raise(w)
    if (phone.matches || e.button > 0 || !e.target.closest('.win__bar') || e.target.closest('button')) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    el.classList.add('is-dragging')
    drag = { w, id: e.pointerId, dx: e.clientX - w.x, dy: e.clientY - w.y }
  })
  root.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) place(drag.w, e.clientX - drag.dx, e.clientY - drag.dy)
  })
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    drag.w.el.classList.remove('is-dragging')
    drag = null
  }
  root.addEventListener('pointerup', endDrag)
  root.addEventListener('pointercancel', endDrag)
  // keep windows on the desk when the screen changes size
  window.addEventListener('resize', () => {
    if (isOpen) for (const w of wins.values()) place(w, w.x, w.y)
  })

  root.addEventListener('focusin', (e) => {
    const el = e.target.closest('.win')
    const w = el && wins.get(el.dataset.key)
    if (w && w !== front() && !w.min) raise(w)
  })

  // on the window, so keys work even before the focus has moved onto the desk
  window.addEventListener(
    'keydown',
    (e) => {
      if (!isOpen || document.querySelector('.palette.is-open')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        // the window in front closes first; with none left, leave the Arena
        const w = front()
        if (w) closeWindow(w.el.dataset.key)
        else close()
        return
      }
      // arrow keys move between the folders on the desk
      const at = icons.indexOf(document.activeElement)
      if (at >= 0 && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault()
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? icons.length - 1 : clamp(at + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1), 0, icons.length - 1)
        icons.forEach((b, i) => (b.tabIndex = i === to ? 0 : -1))
        icons[to].focus()
        return
      }
      if (e.key !== 'Tab') return
      // keep the focus inside the desktop while it's up
      const items = [...root.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent !== null && el.tabIndex >= 0 && !el.closest('.is-min'))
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
