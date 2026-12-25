// Project detail view, a viewing room: the poster flies out of the wall to the centre, holds,
// then lands in a gilt frame under a picture light while its label appears beside it. The frame
// leans toward the pointer, and stepping to the next work swings it out like a door and the next
// one in.
import { posterSrc } from './posters.js'
import { GITHUB_ICON, repoInfo } from './github.js'
import { wingOf } from './projects.js'

const pad = (n) => String(n).padStart(2, '0')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const hostOf = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8m-7 0h7v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

export function createDetail({ projects, gallery, hud, reducedMotion }) {
  const N = projects.length
  const stage = document.getElementById('stage')
  const root = document.createElement('section')
  root.className = 'detail'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'detail-title')
  root.innerHTML = `
    <header class="detail__bar">
      <button class="detail__back" type="button"></button>
      <div class="detail__nav">
        <span class="detail__count"></span>
        <button class="detail__step detail__step--prev" data-step="-1" type="button">${ARROW}<span class="detail__tip"></span></button>
        <button class="detail__step" data-step="1" type="button">${ARROW}<span class="detail__tip"></span></button>
      </div>
    </header>
    <div class="detail__grid">
      <figure class="detail__figure">
        <div class="detail__lamp" aria-hidden="true"></div>
        <div class="detail__frame">
          <div class="detail__slot"></div>
        </div>
        <figcaption class="detail__figcap"></figcaption>
      </figure>
      <div class="detail__info">
        <p class="detail__kicker"></p>
        <h2 class="detail__title" id="detail-title"></h2>
        <p class="detail__year"></p>
        <p class="detail__desc"></p>
        <p class="detail__status" hidden></p>
        <dl class="detail__rows">
          <div class="detail__row"><dt>Medium</dt><dd class="detail__tech"></dd></div>
          <div class="detail__row"><dt>Address</dt><dd class="detail__host"></dd></div>
          <div class="detail__row detail__row--source"><dt>Source</dt><dd class="detail__source"></dd></div>
        </dl>
        <div class="detail__actions">
          <a class="detail__visit" target="_blank" rel="noopener"></a>
          <a class="detail__code" target="_blank" rel="noopener">${GITHUB_ICON}<span>View code</span></a>
        </div>
      </div>
    </div>
  `
  document.body.appendChild(root)

  const flyer = document.createElement('div')
  flyer.className = 'detail__flyer'
  document.body.appendChild(flyer)
  const midcap = document.createElement('p')
  midcap.className = 'detail__midcap'
  midcap.setAttribute('aria-hidden', 'true') // the label says the same
  document.body.appendChild(midcap)

  const $ = (s) => root.querySelector(s)
  const slot = $('.detail__slot')
  const frame = $('.detail__frame')
  const fine = matchMedia('(pointer: fine)').matches && !reducedMotion
  const info = $('.detail__info')
  const media = document.createElement('div')
  media.className = 'detail__media'
  const img = document.createElement('img')
  img.alt = ''
  img.decoding = 'async'
  media.appendChild(img)
  slot.appendChild(media)

  let isOpen = false
  let busy = false
  let current = -1
  let returnRect = null
  const hooks = { fill: [], open: [], close: [] }

  function fill(pi) {
    const p = projects[pi]
    current = pi
    img.src = posterSrc(p)
    img.alt = `Screenshot of ${p.title}`
    $('.detail__count').textContent = `No. ${pad(pi + 1)} of ${pad(N)}`
    const [a, b] = [projects[(pi - 1 + N) % N], projects[(pi + 1) % N]]
    const [prevBtn, nextBtn] = root.querySelectorAll('.detail__step')
    prevBtn.setAttribute('aria-label', `Previous work: ${a.title}`)
    nextBtn.setAttribute('aria-label', `Next work: ${b.title}`)
    prevBtn.querySelector('.detail__tip').textContent = a.title
    nextBtn.querySelector('.detail__tip').textContent = b.title
    $('.detail__kicker').textContent = p.kicker
    $('.detail__title').textContent = p.title
    $('.detail__title').style.setProperty('--longest', Math.max(...p.title.split(/\s+/).map((w) => w.length)))
    $('.detail__year').textContent = `${p.year}, in the ${wingOf(p).name}${p.url ? '' : ', still in progress'}`
    $('.detail__desc').textContent = p.description
    $('.detail__tech').textContent = p.tech.join(', ')
    $('.detail__host').textContent = p.url ? hostOf(p.url) : 'Not deployed yet'
    $('.detail__figcap').textContent = p.url ? `A recording of ${hostOf(p.url)}` : 'A preview poster: the live site is on its way'
    const visit = $('.detail__visit')
    if (p.url) {
      visit.href = p.url
      visit.removeAttribute('aria-disabled')
      visit.removeAttribute('tabindex')
      visit.innerHTML = `Visit the site ${OUT}`
    } else {
      visit.removeAttribute('href')
      visit.setAttribute('aria-disabled', 'true')
      visit.setAttribute('tabindex', '-1')
      visit.textContent = 'Not live yet'
    }
    const repo = repoInfo(p)
    const code = $('.detail__code')
    code.hidden = !repo
    $('.detail__row--source').hidden = !repo
    if (repo) {
      code.href = repo.url
      code.setAttribute('aria-label', `View the code of ${p.title} on GitHub`)
      $('.detail__source').innerHTML = `<a href="${repo.url}" target="_blank" rel="noopener">github.com/${repo.path}</a>${
        repo.team ? `<span class="detail__team">team repo</span>` : ''
      }`
    }
    root.classList.toggle('is-soon', !p.url)
    midcap.innerHTML = `<span>${p.kicker}</span><em>${p.title}</em>`
    hooks.fill.forEach((fn) => fn(pi, media))
  }

  const rectOf = (el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }

  function midRect() {
    const vw = innerWidth
    const vh = innerHeight
    const w = Math.min(vw * (vw < 700 ? 0.86 : 0.5), vh * 0.55 * 1.6)
    const h = w / 1.6
    return { left: (vw - w) / 2, top: (vh - h) / 2 - vh * 0.04, width: w, height: h }
  }

  function placeFlyer(r) {
    Object.assign(flyer.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    })
  }

  /** Animate the flyer from rect `a` to rect `b` (FLIP: sit at b, transform back from a). */
  function fly(a, b, dur) {
    placeFlyer(b)
    if (reducedMotion) dur = 1
    if (leaving && opening) dur /= 3
    const sx = a.width / b.width
    const sy = a.height / b.height
    const tx = a.left - b.left
    const ty = a.top - b.top
    return flyer.animate(
      [
        { transform: `translate(${tx}px, ${ty}px) scale(${sx}, ${sy})` },
        { transform: 'translate(0, 0) scale(1, 1)' },
      ],
      { duration: dur, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: 'both' },
    ).finished
  }

  // Esc or Back while the page is still opening: hurry through what's left, then close
  let opening = null
  let leaving = false
  let cutHold = () => {}
  function open(pi, opts = {}) {
    if (isOpen || busy) return Promise.resolve()
    leaving = false
    opening = openRoom(pi, opts).finally(() => (opening = null))
    return opening
  }

  async function openRoom(pi, opts) {
    busy = true
    isOpen = true
    returnRect = opts.returnRect || null
    $('.detail__back').innerHTML = `${ARROW}<span>Back to the ${returnRect ? 'index' : 'hall'}</span>`
    fill(pi)
    hooks.open.forEach((fn) => fn(pi))
    gallery.setInteractive(false)
    hud.setVisible(false)

    let start = opts.fromRect
    if (!start) {
      await gallery.dollyTo(0.8, opts.quick ? 0.7 : 0.9) // turn to face the work and walk up to it
      if (leaving) return backToHall() // changed their mind before the page showed
      start = gallery.centerRect()
    }
    flyer.appendChild(media)
    flyer.classList.add('is-active')
    placeFlyer(start)
    root.classList.add('is-open')
    stage.classList.add('is-faded')
    document.documentElement.classList.add('detail-open')
    gallery.setCovered?.(true, 'detail')

    // 1) glide to the centre and hold, like the reel
    const mid = midRect()
    await fly(start, mid, 720)
    Object.assign(midcap.style, { top: `${mid.top + mid.height + 18}px` })
    midcap.classList.add('is-visible')
    if (!leaving && !opts.quick) await Promise.race([wait(reducedMotion ? 0 : 700), new Promise((r) => (cutHold = r))])

    // 2) slide into the page layout while the info column fades in
    midcap.classList.remove('is-visible')
    const fin = rectOf(slot)
    root.classList.add('is-revealed')
    await fly(mid, fin, 760)
    slot.appendChild(media)
    flyer.classList.remove('is-active')
    flyer.getAnimations().forEach((a) => a.cancel())
    busy = false
    $('.detail__back').focus({ preventScroll: true })
    if (location.hash !== `#${projects[pi].slug}`) history.pushState({ detail: pi }, '', `#${projects[pi].slug}`)
  }

  async function backToHall() {
    hooks.close.forEach((fn) => fn(current))
    isOpen = false
    await gallery.dollyTo(0, 0.5)
    gallery.setInteractive(true)
    hud.setVisible(true)
    busy = false
  }

  async function close({ fromHistory = false } = {}) {
    if (opening) {
      leaving = true
      cutHold()
      flyer.getAnimations().forEach((a) => (a.playbackRate = 3))
      await opening
    }
    if (!isOpen || busy) return
    busy = true
    hooks.close.forEach((fn) => fn(current))
    lean(0, 0, true)
    const fin = rectOf(slot)
    flyer.appendChild(media)
    flyer.classList.add('is-active')
    placeFlyer(fin)
    root.classList.remove('is-revealed')
    await wait(reducedMotion ? 0 : 180)

    gallery.setCovered?.(false, 'detail')
    stage.classList.remove('is-faded')
    root.classList.add('is-closing')
    const end = returnRect ? returnRect(current) : gallery.centerRect()
    await fly(fin, end, 680)
    root.classList.remove('is-open', 'is-closing')
    document.documentElement.classList.remove('detail-open')
    flyer.classList.remove('is-active')
    flyer.getAnimations().forEach((a) => a.cancel())
    slot.appendChild(media)
    isOpen = false
    if (!returnRect) {
      await gallery.dollyTo(0, 0.8)
      gallery.setInteractive(true)
      hud.setVisible(true)
    }
    busy = false
    if (!fromHistory && history.state && history.state.detail !== undefined) history.back()
  }

  // the frame leans a little toward the pointer, as if you'd tipped your head
  function lean(x, y, now = false) {
    frame.classList.toggle('is-still', now)
    frame.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`)
    frame.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`)
    if (now) frame.getBoundingClientRect()
  }
  if (fine) {
    root.addEventListener('pointermove', (e) => {
      if (!isOpen || busy) return
      const r = frame.getBoundingClientRect()
      lean(clamp((e.clientX - (r.left + r.width / 2)) / innerWidth, -0.5, 0.5) * 2, clamp((e.clientY - (r.top + r.height / 2)) / innerHeight, -0.5, 0.5) * 2)
    })
    root.addEventListener('pointerleave', () => isOpen && !busy && lean(0, 0))
  }

  let stepping = false
  async function step(delta) {
    if (!isOpen || busy || stepping) return
    stepping = true
    const next = (current + delta + N) % N
    root.classList.add('is-stepping')
    // the frame swings away on its hinge, and the next one swings in from the other side
    const swing = (from, to, dur, easing) =>
      reducedMotion ? wait(0) : frame.animate([{ transform: from, opacity: from === 'none' ? 1 : 0 }, { transform: to, opacity: to === 'none' ? 1 : 0 }], { duration: dur, easing }).finished
    await swing('none', `translateX(${-delta * 6}%) rotateY(${-delta * 70}deg)`, 240, 'cubic-bezier(0.5, 0, 0.75, 0)')
    fill(next)
    gallery.goToProject(next)
    history.replaceState({ detail: next }, '', `#${projects[next].slug}`)
    root.classList.remove('is-stepping')
    await swing(`translateX(${delta * 6}%) rotateY(${delta * 70}deg)`, 'none', 460, 'cubic-bezier(0.2, 0.9, 0.3, 1.05)')
    stepping = false
  }

  $('.detail__back').addEventListener('click', () => close())
  root.querySelectorAll('.detail__step').forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)))
  window.addEventListener('keydown', (e) => {
    if (!isOpen) return
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
    else return
    e.preventDefault()
  })
  window.addEventListener('popstate', () => {
    if (isOpen && !location.hash) close({ fromHistory: true })
  })

  return {
    open,
    close,
    get isOpen() {
      return isOpen
    },
    get current() {
      return current
    },
    on(type, fn) {
      hooks[type].push(fn)
    },
    statusEl: $('.detail__status'),
  }
}
