// Gallery HUD: the brand, the pill bar, and the dock at the bottom: a museum wall label for the
// work in front of you (it flips over like a card as you walk to the next one), a row of stops to
// jump between works, and arrows that name where they lead.
import { wingOf } from './projects.js'

const pad = (n) => String(n).padStart(2, '0')
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

export function createHud(root, projects, { onPrev, onNext, onOpen, onGo = () => {} }) {
  const N = projects.length
  const manyWings = new Set(projects.map((p) => p.wing)).size > 1
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  root.innerHTML = `
    <a class="brand" href="/" aria-label="Steven Widinata, collected works">
      <span class="brand__mark"></span>
      <span class="brand__text">Steven Widinata<em>Collected works</em></span>
    </a>
    <div class="pills" role="toolbar" aria-label="Gallery controls"></div>
    <div class="dock">
      <button class="arrow arrow--prev" type="button">${ARROW}<span class="arrow__tip"></span></button>
      <div class="label">
        <div class="label__card">
          <p class="label__no" aria-hidden="true"></p>
          <div class="label__text" aria-live="polite">
            <h1 class="label__title"></h1>
            <p class="label__meta"></p>
            <p class="label__status"></p>
          </div>
          <button class="label__open" type="button">View the work</button>
        </div>
        <ol class="stops" aria-label="All works in the hall">
          ${projects
            .map((p, i) => `<li><button class="stop" type="button" data-pi="${i}" aria-label="No. ${i + 1}, ${p.title}"><span class="stop__tip" aria-hidden="true">${p.title}</span></button></li>`)
            .join('')}
        </ol>
      </div>
      <button class="arrow arrow--next" type="button">${ARROW}<span class="arrow__tip"></span></button>
    </div>
    <p class="hint">${matchMedia('(pointer: coarse)').matches ? 'Swipe up to walk the hall' : 'Scroll, drag or use the arrow keys to walk the hall'}</p>
    <nav class="sr-only" aria-label="All projects">
      <ul>${projects
        .map((p) => `<li>${p.url ? `<a href="${p.url}" target="_blank" rel="noopener">${p.title}</a>` : `${p.title} (coming soon)`}</li>`)
        .join('')}</ul>
    </nav>
  `
  const $ = (s) => root.querySelector(s)
  const card = $('.label__card')
  const prev = $('.arrow--prev')
  const next = $('.arrow--next')
  const stops = [...root.querySelectorAll('.stop')]
  let lastFocus = null
  prev.addEventListener('click', onPrev)
  next.addEventListener('click', onNext)
  $('.label__open').addEventListener('click', onOpen)
  stops.forEach((b) => b.addEventListener('click', () => onGo(+b.dataset.pi)))

  let current = -1
  let flipTimer = 0
  function paint(pi) {
    const p = projects[pi]
    $('.label__no').textContent = pad(pi + 1)
    $('.label__title').textContent = p.title
    // name the wing only when the hall holds more than one
    $('.label__meta').textContent = `${p.kicker}, ${p.year}${manyWings ? `, in the ${wingOf(p).name}` : ''}`
    card.classList.toggle('is-soon', !p.url)
    const a = projects[(pi - 1 + N) % N]
    const b = projects[(pi + 1) % N]
    prev.querySelector('.arrow__tip').textContent = a.title
    next.querySelector('.arrow__tip').textContent = b.title
    prev.setAttribute('aria-label', `Previous work: ${a.title}`)
    next.setAttribute('aria-label', `Next work: ${b.title}`)
    stops.forEach((s, i) => s.toggleAttribute('aria-current', i === pi))
  }

  return {
    pills: $('.pills'),
    setProject(pi) {
      if (pi === current) return
      const dir = current < 0 ? 0 : ((pi - current + N) % N) <= N / 2 ? 1 : -1
      current = pi
      clearTimeout(flipTimer)
      if (reduced || dir === 0) return paint(pi)
      // the card turns over on its top edge, and the new label comes round on the other side
      card.style.setProperty('--dir', dir)
      card.classList.remove('is-flipping-in')
      card.classList.add('is-flipping-out')
      flipTimer = setTimeout(() => {
        paint(pi)
        card.classList.remove('is-flipping-out')
        card.classList.add('is-flipping-in')
        flipTimer = setTimeout(() => card.classList.remove('is-flipping-in'), 380)
      }, 170)
    },
    setStatus(html) {
      $('.label__status').innerHTML = html
    },
    hideHint() {
      $('.hint').classList.add('is-hidden')
    },
    setVisible(v) {
      root.classList.toggle('is-hidden', !v)
      if (!v && root.contains(document.activeElement)) lastFocus = document.activeElement
      root.inert = !v // out of the tab order too, not only out of sight
      if (!v || !lastFocus) return
      lastFocus.focus({ preventScroll: true }) // back to the button that led away
      lastFocus = null
    },
  }
}

/** Small helper for the top-right pill buttons other modules add. */
export function addPill(bar, { label, title, onClick, order = 0 }) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'pill'
  b.style.order = order
  b.innerHTML = label
  if (title) {
    b.title = title
    b.setAttribute('aria-label', title)
  }
  b.addEventListener('click', onClick)
  bar.appendChild(b)
  return b
}
