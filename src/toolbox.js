// The Toolbox: the tools I built to help me work, sold from a vending machine (see toolboxScene.js).
// Click a snack or type its code: the coil turns, it drops, and its page opens beside it as the back
// of the pack. The machine is drawn in 3D; the slots and keys over it are real buttons, so it works
// from the keyboard and with a screen reader. Without WebGL the same shelves are drawn flat.
import { posterSrc, videoSrc } from './posters.js'
import { statusInfo, statusDot } from './status.js'
import { GITHUB_ICON, repoInfo } from './github.js'
import { CODES } from './projects.js'
import { createToolboxScene } from './toolboxScene.js'
import { drawSnack } from './toolboxArt.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const ICONS = {
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 3.5 9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.5v11l9-5.5z" fill="currentColor"/></svg>',
}
const IDLE = 'Type a code'

export function createToolbox({ works, wing, reducedMotion, lowPower = false, sound = () => {}, onOpen = () => {}, onClose = () => {} }) {
  const at = CODES.map((code) => works.find((p) => p.code === code) || null)
  const saveData = navigator.connection && navigator.connection.saveData
  const playVideo = !reducedMotion && !saveData

  const root = document.createElement('section')
  root.className = 'toolbox'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'toolbox-title')
  root.tabIndex = -1
  root.hidden = true
  root.innerHTML = `
    <div class="toolbox__room">
      <div class="toolbox__intro">
        <h2 class="toolbox__title" id="toolbox-title"><span class="sr-only">${esc(wing.name)}: </span>${esc(wing.about)}</h2>
        <p class="toolbox__note">Pick a snack, or type its code</p>
      </div>
      <ul class="toolbox__slots" aria-label="Vending machine">
        ${CODES.map((code, i) => {
          const p = at[i]
          return `<li><button class="slot${p ? '' : ' slot--empty'}" type="button" data-slot="${i}" tabindex="${i === CODES.indexOf(works[0]?.code) ? 0 : -1}" aria-label="${code}, ${p ? `${esc(p.title)}, ${esc(p.kicker)}` : 'empty, restocking soon'}">
            <span class="slot__tag"><b>${code}</b><span${p ? ' translate="no"' : ''}>${p ? esc(p.title) : 'Restocking soon'}</span></span>
          </button></li>`
        }).join('')}
      </ul>
      <div class="pad" role="group" aria-label="Keypad">
        <p class="pad__display" role="status"><span>${IDLE}</span></p>
        <div class="pad__keys">
          ${['A', '1', 'B', '2', 'C', '3'].map((k) => `<button class="pad__key" type="button" data-key="${k}">${k}</button>`).join('')}
          <button class="pad__key pad__key--clear" type="button" data-key="clear">Clear</button>
        </div>
      </div>
    </div>
    <article class="pack" aria-labelledby="pack-title" hidden></article>
    <button class="toolbox__leave" type="button">Back to the entrance <kbd>Esc</kbd></button>
  `
  document.body.appendChild(root)
  const $ = (s) => root.querySelector(s)
  const room = $('.toolbox__room')
  const pad = $('.pad')
  const display = $('.pad__display span')
  const pack = $('.pack')
  const leave = $('.toolbox__leave')
  const slots = [...root.querySelectorAll('.slot')]
  root.prepend(leave) // first for the keyboard

  // ---------- the machine ----------
  let scene // made on the first visit; null when WebGL isn't available
  const px = (n) => `${n.toFixed(1)}px`
  function placeOver(rects, panel) {
    rects.forEach((r, i) => {
      const s = slots[i].style
      s.translate = `${px(r.x)} ${px(r.y)}`
      s.width = px(r.w)
      s.height = px(r.h)
    })
    pad.classList.toggle('is-mounted', !!panel)
    const s = pad.style
    s.translate = panel ? `${px(panel.x)} ${px(panel.y)}` : ''
    s.width = panel ? px(panel.w) : ''
    s.height = panel ? px(panel.h) : ''
    s.fontSize = panel ? px(panel.w / 10) : ''
  }
  function makeScene() {
    scene = createToolboxScene({ host: room, works, name: wing.name, reducedMotion, lowPower, sound, onPlace: placeOver })
    if (scene) return
    root.classList.add('is-flat')
    slots.forEach((el, i) => {
      if (!at[i]) return
      const c = document.createElement('canvas')
      c.height = 300
      drawSnack(c, at[i])
      el.prepend(c)
    })
  }

  let prepared = null
  /** Build the 3D ahead of the visit. */
  const prepare = () =>
    (prepared ??= (async () => {
      if (scene === undefined) makeScene()
      await scene?.prepare()
    })().catch(() => {}))

  let isOpen = false
  let sites
  let lastFocus = null
  let typed = ''
  let current = -1 // the slot whose page is open, or on its way
  let sale = 0 // counts sales, so a cancelled one can't open its page
  let clearTimer = 0

  // ---------- the display and its keypad ----------
  function show(text, later = null) {
    clearTimeout(clearTimer)
    display.textContent = text
    if (later) clearTimer = setTimeout(() => (display.textContent = later), 2200)
  }
  function press(k) {
    if (current >= 0) return
    if (k === 'clear') {
      typed = ''
      sound('key')
      return show(IDLE)
    }
    if (/[ABC]/.test(k)) typed = k
    else if (typed.length === 1) typed += k
    else {
      sound('buzz')
      return show('Letter first', IDLE)
    }
    sound('key')
    if (typed.length < 2) return show(`${typed}_`)
    const i = CODES.indexOf(typed)
    typed = ''
    buy(i)
  }

  // ---------- buying ----------
  async function buy(i, quick = false) {
    if (current >= 0) return
    typed = ''
    const p = at[i]
    if (!p) {
      sound('buzz')
      show(`${CODES[i]} is sold out`, IDLE)
      if (!reducedMotion) slots[i].animate([{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 160, iterations: 2 })
      return
    }
    current = i
    const mine = ++sale
    focusSlot(i, false)
    show(p.title)
    scene?.hover(-1)
    root.classList.add('is-selling')
    fillPack(p)
    if (scene) await scene.vend(i, quick)
    if (mine !== sale || !isOpen) return
    pack.hidden = false
    pack.scrollTop = 0
    pack.getBoundingClientRect()
    root.classList.add('has-pack')
    room.inert = true
    sound('open')
    syncHash()
    const v = pack.querySelector('video')
    if (v) v.play().catch(() => {})
    pack.querySelector('.pack__close').focus({ preventScroll: true })
  }

  /** Put the snack back, or cancel one that's still falling. */
  function putBack(refocus = true) {
    if (current < 0) return
    const i = current
    current = -1
    sale++
    room.inert = false
    root.classList.remove('has-pack', 'is-selling')
    pack.querySelector('video')?.pause()
    scene?.putBack()
    sound('close')
    show(IDLE)
    syncHash()
    setTimeout(() => current < 0 && (pack.hidden = true), reducedMotion ? 0 : 320)
    if (refocus) focusSlot(i)
  }

  /** The project's page: the back of its pack. */
  function fillPack(p) {
    const repo = repoInfo(p)
    const vid = p.url && playVideo ? videoSrc(p) : null
    pack.innerHTML = `
      <div class="pack__screen">
        ${
          vid
            ? `<video src="${vid}" poster="${posterSrc(p)}" width="1280" height="800" muted loop playsinline preload="metadata" aria-label="${esc(p.title)}, a recording of the live site"></video>
               <button class="pack__play" type="button" aria-label="Pause the recording">${ICONS.pause}</button>`
            : `<img src="${posterSrc(p)}" alt="${esc(p.title)}, the live site" width="1280" height="800" decoding="async" />`
        }
      </div>
      <div class="pack__body">
        <h3 class="pack__title" id="pack-title" translate="no">${esc(p.title)}</h3>
        <p class="pack__kicker">${esc(p.kicker)}</p>
        <p class="pack__desc">${esc(p.description)}</p>
        <dl class="pack__facts">
          <div><dt>Ingredients</dt><dd translate="no">${esc(p.tech.join(', '))}</dd></div>
          <div><dt>Site</dt><dd class="pack__status" data-status="${p.slug}"></dd></div>
          <div><dt>Made in</dt><dd>${p.year}</dd></div>
        </dl>
      </div>
      <p class="pack__actions">
        ${p.url ? `<a class="pack__btn pack__btn--main" href="${p.url}" target="_blank" rel="noopener">Visit site</a>` : ''}
        ${repo ? `<a class="pack__btn" href="${repo.url}" target="_blank" rel="noopener">${GITHUB_ICON}View code${repo.team ? ' (team repo)' : ''}</a>` : ''}
      </p>
      <button class="pack__close" type="button" aria-label="Put ${esc(p.title)} back">${ICONS.close}</button>`
    pack.prepend(pack.querySelector('.pack__close'))
    renderStatus()
  }

  function renderStatus() {
    root.querySelectorAll('[data-status]').forEach((el) => {
      const info = statusInfo(works.find((w) => w.slug === el.dataset.status), sites)
      el.innerHTML = `${statusDot(info.state)}<span>${info.label}</span>`
    })
  }

  /** The address follows what's open: /#toolbox/slug. */
  function syncHash() {
    if (!isOpen) return
    const hash = current >= 0 ? `#toolbox/${at[current].slug}` : '#toolbox'
    if (location.hash !== hash) history.replaceState(null, '', hash)
  }

  function focusSlot(i, focus = true) {
    slots.forEach((b, k) => (b.tabIndex = k === i ? 0 : -1))
    if (focus) slots[i].focus({ preventScroll: true })
  }

  // ---------- open / close ----------
  /** Stand at the machine; with a slug, that project is sold straight away. `walked`: you came up to it in the foyer. */
  function open(slug = null, { walked = false } = {}) {
    const first = !isOpen
    if (first) {
      isOpen = true
      lastFocus = document.activeElement
      root.hidden = false
      root.getBoundingClientRect()
      root.classList.add('is-open')
      if (scene === undefined) makeScene()
      scene?.start(walked)
      onOpen()
      if (!walked) sound('tubes')
      syncHash()
    }
    const i = slug ? at.findIndex((p) => p && p.slug === slug) : -1
    if (i >= 0) {
      if (current === i) return
      if (current >= 0) putBack(false)
      // let the lights come on before the first sale
      setTimeout(() => isOpen && buy(i, !first), first && !reducedMotion ? (walked ? 450 : 900) : 0)
    }
    if (first) root.focus({ preventScroll: true }) // the arrow keys and Tab go to the slots from here
  }

  /** `leaving`: the visitor walked out, rather than on to another room or a work in the hall. */
  function close({ leaving = false } = {}) {
    if (!isOpen) return
    if (current >= 0) putBack(false)
    isOpen = false
    root.classList.remove('is-open')
    show(IDLE)
    if (location.hash.startsWith('#toolbox')) history.replaceState(null, '', location.pathname)
    setTimeout(() => {
      if (isOpen) return
      root.hidden = true
      scene?.stop()
    }, reducedMotion ? 0 : 400)
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus?.({ preventScroll: true })
    onClose(leaving)
  }

  // ---------- input ----------
  root.addEventListener('click', (e) => {
    if (e.target.closest('.toolbox__leave')) return close({ leaving: true })
    if (e.target.closest('.pack__close')) return putBack()
    const play = e.target.closest('.pack__play')
    if (play) {
      const v = pack.querySelector('video')
      const on = v.paused
      if (on) v.play().catch(() => {})
      else v.pause()
      play.innerHTML = on ? ICONS.pause : ICONS.play
      play.setAttribute('aria-label', on ? 'Pause the recording' : 'Play the recording')
      return
    }
    const key = e.target.closest('[data-key]')
    if (key) return press(key.dataset.key)
    const slot = e.target.closest('[data-slot]')
    if (slot) return buy(+slot.dataset.slot)
    // a click on the room, past the open page, puts the snack back
    if (root.classList.contains('has-pack') && !e.target.closest('.pack')) putBack()
  })
  slots.forEach((el, i) => {
    const on = () => current < 0 && scene?.hover(i)
    const off = () => scene?.hover(-1)
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && on())
    el.addEventListener('pointerleave', off)
    el.addEventListener('focus', () => el.matches(':focus-visible') && on())
    el.addEventListener('blur', off)
  })

  window.addEventListener(
    'keydown',
    (e) => {
      if (!isOpen || document.querySelector('.palette.is-open')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (current >= 0) putBack()
        else close({ leaving: true })
        return
      }
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey
      if (plain && /^[abc123]$/i.test(e.key) && current < 0) {
        const k = e.key.toUpperCase()
        press(k)
        const el = pad.querySelector(`[data-key="${k}"]`)
        el.classList.add('is-down')
        setTimeout(() => el.classList.remove('is-down'), 120)
        return
      }
      if (plain && e.key === 'Backspace' && current < 0) return press('clear')
      const i = slots.indexOf(document.activeElement)
      const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key]
      if (move && document.activeElement === root && current < 0) {
        e.preventDefault()
        return focusSlot(slots.findIndex((b) => b.tabIndex === 0))
      }
      if (i >= 0 && move) {
        e.preventDefault()
        const to = i + move
        const sameRow = Math.floor(to / 3) === Math.floor(i / 3)
        if (to >= 0 && to < 9 && (Math.abs(move) === 3 || sameRow)) focusSlot(to)
        return
      }
      if (e.key !== 'Tab') return
      // keep the focus in the room
      const items = [...root.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent !== null && el.tabIndex >= 0 && !el.closest('[inert]'))
      const first = items[0]
      const last = items[items.length - 1]
      const el = document.activeElement
      if (!root.contains(el) || (e.shiftKey ? el === first : el === last)) {
        e.preventDefault()
        ;(e.shiftKey && root.contains(el) ? last : first).focus()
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
