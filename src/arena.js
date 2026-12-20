// The Arena: the competition wing, laid out as a computer desktop instead of a hall. Each
// competition is a folder on the desktop; inside it, each project built for it is a file. Opening a
// file shows the project, the competition it was made for, and links to the site and the code.
import { posterSrc } from './posters.js'
import { statusInfo, statusDot } from './status.js'
import { GITHUB_ICON, repoInfo } from './github.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`

const FOLDER_ICON = `<svg class="arena__glyph" viewBox="0 0 64 52" aria-hidden="true">
  <path class="arena__folder-back" d="M2 8a4 4 0 0 1 4-4h17l6 6h29a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"/>
  <path class="arena__folder-front" d="M2 18a4 4 0 0 1 4-4h52a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"/>
</svg>`

export function createArena({ competitions, reducedMotion, onClose = () => {} }) {
  const works = competitions.flatMap((c) => c.works)
  const root = document.createElement('section')
  root.className = 'arena'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'arena-title')
  root.hidden = true
  root.innerHTML = `
    <header class="arena__bar">
      <h2 class="arena__name" id="arena-title">Arena</h2>
      <p class="arena__about">Built for competitions · ${count(works.length, 'project')} · ${count(competitions.length, 'competition')}</p>
      <time class="arena__clock"></time>
      <button class="arena__leave" type="button">Back to the Studio <kbd>Esc</kbd></button>
    </header>
    <div class="arena__desk">
      <ul class="arena__icons" aria-label="Competitions">
        ${competitions
          .map(
            (c, i) => `<li><button class="arena__icon" type="button" data-folder="${i}">
              ${FOLDER_ICON}
              <span class="arena__label">${esc(c.name)}</span>
            </button></li>`,
          )
          .join('')}
      </ul>
      <div class="arena__windows"></div>
    </div>
  `
  document.body.appendChild(root)
  const $ = (s) => root.querySelector(s)
  const layer = $('.arena__windows')
  const clock = $('.arena__clock')

  let isOpen = false
  let sites
  let lastFocus = null
  let clockTimer = 0
  let z = 1
  const wins = new Map() // key → { el, opener }

  const tick = () => {
    const now = new Date()
    clock.dateTime = now.toISOString()
    clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  function raise(el) {
    el.style.zIndex = ++z
    layer.querySelectorAll('.win').forEach((w) => w.classList.toggle('is-front', w === el))
  }

  /** Open (or bring forward) a window. `body` fills it; the first time it gets the focus. */
  function openWindow(key, { title, sub, body, kind, opener }) {
    const had = wins.get(key)
    if (had) {
      raise(had.el)
      had.el.querySelector('.win__close').focus({ preventScroll: true })
      return had.el
    }
    const id = `win-${key.replace(/\W/g, '-')}`
    const el = document.createElement('div')
    el.className = `win win--${kind}`
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-labelledby', `${id}-title`)
    el.dataset.key = key
    el.innerHTML = `
      <div class="win__bar">
        <p class="win__title" id="${id}-title">${esc(title)}${sub ? ` <span>${esc(sub)}</span>` : ''}</p>
        <button class="win__close" type="button" aria-label="Close ${esc(title)}">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="win__body">${body}</div>
    `
    layer.appendChild(el)
    wins.set(key, { el, opener })
    raise(el)
    requestAnimationFrame(() => el.classList.add('is-in'))
    const first = el.querySelector('.win__body a, .win__body button') || el.querySelector('.win__close')
    setTimeout(() => first.focus({ preventScroll: true }), reducedMotion ? 0 : 60)
    renderStatus()
    return el
  }

  function closeWindow(key) {
    const w = wins.get(key)
    if (!w) return
    wins.delete(key)
    w.el.remove()
    const front = [...layer.querySelectorAll('.win')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0]
    if (front) raise(front)
    const back = w.opener && document.body.contains(w.opener) ? w.opener : front?.querySelector('.win__close') || root.querySelector('.arena__icon')
    back?.focus({ preventScroll: true })
  }

  function openFolder(fi, opener) {
    const c = competitions[fi]
    return openWindow(`folder-${fi}`, {
      kind: 'folder',
      title: c.name,
      sub: count(c.works.length, 'file'),
      opener,
      body: `<ul class="files">${c.works
        .map(
          (p) => `<li><button class="file" type="button" data-file="${p.slug}">
            <span class="file__thumb"><img src="${posterSrc(p)}" alt="" loading="lazy" decoding="async" /></span>
            <span class="file__name">${esc(p.title)}</span>
            <span class="file__meta">${esc(p.kicker)}</span>
          </button></li>`,
        )
        .join('')}</ul>`,
    })
  }

  function openFile(slug, opener) {
    const p = works.find((w) => w.slug === slug)
    if (!p) return
    const repo = repoInfo(p)
    return openWindow(`file-${slug}`, {
      kind: 'file',
      title: p.title,
      sub: p.competition,
      opener,
      body: `
        <img class="sheet__shot" src="${posterSrc(p)}" alt="${esc(p.title)}, the live site" decoding="async" />
        <div class="sheet__text">
          <dl class="sheet__facts">
            <div><dt>Project</dt><dd>${esc(p.title)}</dd></div>
            <div><dt>Competition</dt><dd>${esc(p.competition)}</dd></div>
            <div><dt>Status</dt><dd class="sheet__status" data-status="${p.slug}"></dd></div>
          </dl>
          <p class="sheet__desc">${esc(p.description)}</p>
          <p class="sheet__tech">${p.tech.map(esc).join(' · ')}</p>
          <p class="sheet__actions">
            ${p.url ? `<a class="sheet__btn sheet__btn--main" href="${p.url}" target="_blank" rel="noopener">Visit site <span aria-hidden="true">↗</span></a>` : ''}
            ${repo ? `<a class="sheet__btn" href="${repo.url}" target="_blank" rel="noopener">${GITHUB_ICON} View code${repo.team ? ' (team repo)' : ''}</a>` : ''}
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

  /** Show the desktop; with a slug, that project's folder and file open on it. */
  function open(slug = null) {
    if (!isOpen) {
      isOpen = true
      lastFocus = document.activeElement
      root.hidden = false
      document.documentElement.classList.add('arena-open')
      tick()
      clockTimer = setInterval(tick, 15000)
      requestAnimationFrame(() => root.classList.add('is-open'))
    }
    const fi = slug ? competitions.findIndex((c) => c.works.some((p) => p.slug === slug)) : -1
    if (fi >= 0) {
      const icon = root.querySelector(`[data-folder="${fi}"]`)
      const folder = openFolder(fi, icon)
      openFile(slug, folder.querySelector(`[data-file="${slug}"]`))
    } else {
      setTimeout(() => root.querySelector('.arena__icon').focus({ preventScroll: true }), reducedMotion ? 0 : 60)
    }
  }

  function close() {
    if (!isOpen) return
    isOpen = false
    clearInterval(clockTimer)
    root.classList.remove('is-open')
    document.documentElement.classList.remove('arena-open')
    setTimeout(
      () => {
        if (isOpen) return
        root.hidden = true
        for (const key of [...wins.keys()]) {
          wins.get(key).el.remove()
          wins.delete(key)
        }
      },
      reducedMotion ? 0 : 450,
    )
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus?.({ preventScroll: true })
    onClose()
  }

  root.addEventListener('click', (e) => {
    const folder = e.target.closest('[data-folder]')
    if (folder) return openFolder(+folder.dataset.folder, folder)
    const file = e.target.closest('[data-file]')
    if (file) return openFile(file.dataset.file, file)
    const x = e.target.closest('.win__close')
    if (x) return closeWindow(x.closest('.win').dataset.key)
    if (e.target.closest('.arena__leave')) return close()
  })
  root.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.win')
    if (w) raise(w)
  })
  root.addEventListener('focusin', (e) => {
    const w = e.target.closest('.win')
    if (w && !w.classList.contains('is-front')) raise(w)
  })
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      // the window in front closes first; with none left, leave the Arena
      const front = layer.querySelector('.win.is-front')
      if (front) closeWindow(front.dataset.key)
      else close()
      return
    }
    if (e.key !== 'Tab') return
    // keep the focus inside the desktop while it's up
    const items = [...root.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent !== null)
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  })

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
