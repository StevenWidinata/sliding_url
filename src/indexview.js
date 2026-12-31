// Index: a visitor's map of the hall (click a spot to walk there) beside a list of every work.
// Hovering a work hangs its picture in the middle of the map; the map tips toward the pointer.
// Also the whole site when WebGL is unavailable (then there's no plan to walk).
import { posterSrc } from './posters.js'
import { statusInfo, statusDot, STATUS_COLORS } from './status.js'
import { GITHUB_ICON, repoInfo } from './github.js'
import { WINGS } from './projects.js'
import { toneOf } from './arenaArt.js'
import { drawSnack } from './toolboxArt.js'

const pad = (n) => String(n).padStart(2, '0')
const SVG_R = 100 // outer wall radius in the plan's own units

/** Top-down drawing of the ring: walls, skylight, the doorway at the bottom, and a spot per frame. */
function planSvg(plan, projects) {
  const k = SVG_R / plan.outer
  const ri = plan.inner * k
  const ro = SVG_R
  const rc = (ri + ro) / 2
  // rotate so the doorway sits at the bottom; walking direction runs clockwise from there
  const at = (angle, r) => {
    const a = angle - plan.door.angle
    return [r * Math.sin(a), r * Math.cos(a)]
  }
  const gapHalf = (plan.door.width / 2 / plan.outer) * 1.15
  const [gx1, gy1] = at(plan.door.angle + gapHalf, ro)
  const [gx2, gy2] = at(plan.door.angle - gapHalf, ro)
  // each wing's stretch of floor, shaded in its colour, with a line across the hall at every archway
  const arc = (from, to, r) => {
    const n = Math.max(2, Math.ceil(Math.abs(to - from) / 0.02))
    return Array.from({ length: n + 1 }, (_, i) => {
      const [x, y] = at(from + ((to - from) * i) / n, r)
      return `${i ? 'L' : 'M'} ${x.toFixed(2)} ${y.toFixed(2)}`
    }).join(' ')
  }
  const tintOf = (id) => WINGS.find((w) => w.id === id).tint
  const wings = (plan.wings || [])
    .map((w) => `<path class="plan__wing" d="${arc(w.from, w.to, rc)}" stroke="${tintOf(w.id)}" stroke-width="${(ro - ri).toFixed(2)}"><title>${WINGS.find((x) => x.id === w.id).name}</title></path>`)
    .join('')
  const arches = (plan.archways || [])
    .map((th) => {
      const [x1, y1] = at(th, ri)
      const [x2, y2] = at(th, ro)
      return `<path class="plan__arch" d="M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}"></path>`
    })
    .join('')
  const spots = plan.positions
    .map(({ slot, pi, angle, inner }) => {
      const [x, y] = at(angle, inner ? ri + 4.2 : ro - 4.2)
      return `<g class="plan__spot" data-pi="${pi}" data-slot="${slot}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">
          <circle class="plan__halo" r="8.5"></circle>
          <circle class="plan__disc" r="5.6"></circle>
          <text class="plan__num" y="1.9">${pad(pi + 1)}</text>
          <circle class="plan__status" data-status="${pi}" cx="4.4" cy="-4.4" r="1.6"></circle>
        </g>`
    })
    .join('')
  return `
    <svg class="plan__svg" viewBox="-118 -118 236 248" role="img" aria-label="Floor plan of the hall with ${projects.length} works">
      <defs>
        <marker id="plan-arrow" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L6 3 L0 6 z" class="plan__arrowhead"></path>
        </marker>
      </defs>
      <circle class="plan__floor" r="${rc}" stroke-width="${ro - ri}"></circle>
      ${wings}
      <circle class="plan__sky" r="${rc}"></circle>
      ${arches}
      <circle class="plan__wall" r="${ri}"></circle>
      <path class="plan__wall" d="M ${gx1.toFixed(2)} ${gy1.toFixed(2)} A ${ro} ${ro} 0 1 0 ${gx2.toFixed(2)} ${gy2.toFixed(2)}"></path>
      <g class="plan__door" transform="translate(0 ${ro})">
        <path d="M -9 0 L -9 9 M 9 0 L 9 9"></path>
        <path class="plan__arrow" d="M 0 15 L 0 3 M -3 6 L 0 3 L 3 6"></path>
        <text y="24">Entrance</text>
      </g>
      <path class="plan__dir" marker-end="url(#plan-arrow)" d="${(() => {
        const [x1, y1] = at(plan.door.angle + 0.35, rc)
        const [x2, y2] = at(plan.door.angle + 0.75, rc)
        return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rc} ${rc} 0 0 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`
      })()}"></path>
      ${spots}
      <g class="plan__here" hidden><circle r="3.4"></circle><circle class="plan__here-ring" r="3.4"></circle></g>
    </svg>`
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// the Arena's pixel folder, as a 16 by 16 icon: ink outline, back and tab in the darker tone, front in the lighter
const FOLDER_ICON = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M1 2h6v1h8v11H1z" fill="var(--a-ink)"/><path d="M2 3h4v1h8v9H2z" fill="var(--tone-back)"/><path d="M1 7h14v7H1z" fill="var(--a-ink)"/><path d="M2 8h12v5H2z" fill="var(--tone)"/><path d="M2 8h12v1H2z" fill="var(--tone-hi)"/></svg>'

/** The Arena's works, by competition: each sticks out of its competition's folder and opens it on the Arena's desktop. */
function arenaSection(competitions, after) {
  const arena = WINGS.find((w) => w.id === 'arena')
  const works = competitions.flatMap((c, ci) => c.works.map((p) => ({ p, tone: toneOf(ci) })))
  if (!arena || !works.length) return ''
  return `
      <section class="wing wing--arena" aria-labelledby="wing-arena">
        <h3 class="wing__head" id="wing-arena"><span class="wing__swatch" style="background:${arena.tint}" aria-hidden="true"></span><span class="wing__name">${arena.name}</span><span class="wing__about">${arena.about}, ${works.length}</span></h3>
        <ol class="works">
        ${works
          .map(({ p, tone }, k) => {
            const repo = repoInfo(p)
            return `
          <li class="work${p.url ? '' : ' work--soon'}" style="--d:${after + k};--tone:${tone.front};--tone-back:${tone.back};--tone-hi:${tone.hi};--tone-dot:${tone.dot}">
            <button class="work__open" type="button" data-room="arena" data-slug="${p.slug}" aria-label="Open ${esc(p.title)} in the Arena">
              <span class="work__media"><span class="work__folder"><img src="${posterSrc(p)}" alt="" loading="lazy" decoding="async" /><span class="work__flap"></span></span></span>
              <span class="work__num work__num--arena" aria-hidden="true">${FOLDER_ICON}</span>
              <span class="work__text">
                <span class="work__title">${esc(p.title)}</span>
                <span class="work__kicker">${esc(p.competition)}</span>
                <span class="work__status" data-room-status="${p.slug}"></span>
              </span>
            </button>
            ${
              repo
                ? `<a class="work__gh" href="${repo.url}" target="_blank" rel="noopener" aria-label="${esc(p.title)} on GitHub${repo.team ? ' (team repo)' : ''}" title="github.com/${repo.path}">${GITHUB_ICON}</a>`
                : ''
            }
          </li>`
          })
          .join('')}
        </ol>
      </section>`
}

/** The Toolbox's works: each snack on a lit shelf, beside its code; it opens at the vending machine. */
function toolboxSection(works, after) {
  const wing = WINGS.find((w) => w.id === 'toolbox')
  if (!wing || !works.length) return ''
  return `
      <section class="wing wing--toolbox" aria-labelledby="wing-toolbox">
        <h3 class="wing__head" id="wing-toolbox"><span class="wing__swatch" style="background:${wing.tint}" aria-hidden="true"></span><span class="wing__name">${wing.name}</span><span class="wing__about">${wing.about}, ${works.length}</span></h3>
        <ol class="works">
        ${works
          .map((p, k) => {
            const repo = repoInfo(p)
            return `
          <li class="work${p.url ? '' : ' work--soon'}" style="--d:${after + k}">
            <button class="work__open" type="button" data-room="toolbox" data-slug="${p.slug}" aria-label="Open ${esc(p.title)} in the Toolbox">
              <span class="work__media"><canvas height="240" data-snack="${p.slug}"></canvas></span>
              <span class="work__num work__num--toolbox">${p.code}</span>
              <span class="work__text">
                <span class="work__title">${esc(p.title)}</span>
                <span class="work__kicker">${esc(p.kicker)}</span>
                <span class="work__status" data-room-status="${p.slug}"></span>
              </span>
            </button>
            ${
              repo
                ? `<a class="work__gh" href="${repo.url}" target="_blank" rel="noopener" aria-label="${esc(p.title)} on GitHub${repo.team ? ' (team repo)' : ''}" title="github.com/${repo.path}">${GITHUB_ICON}</a>`
                : ''
            }
          </li>`
          })
          .join('')}
        </ol>
      </section>`
}

export function createIndexView({ projects, competitions = [], toolboxWorks = [], gallery, hud, getDetail, onRoom = () => {}, standalone = false }) {
  const arenaWorks = competitions.flatMap((c) => c.works)
  const roomWorks = [...arenaWorks, ...toolboxWorks]
  const total = projects.length + roomWorks.length
  const roomCount = ['one room', 'two rooms', 'three rooms'][(arenaWorks.length ? 1 : 0) + (toolboxWorks.length ? 1 : 0)]
  const plan = !standalone && gallery.plan ? gallery.plan() : null
  const live = [...projects, ...roomWorks].filter((p) => p.url).length
  const root = document.createElement('section')
  root.className = 'index'
  root.setAttribute('aria-label', 'Index of all works')
  root.innerHTML = `
    <header class="index__head">
      <div class="index__heading">
        <h2 class="index__title">Index</h2>
        <p class="index__meta">
          <span>${total} works in ${roomCount}</span>
          <span>${statusDot('ok')} ${live} online</span>
          ${live < total ? `<span>${statusDot('soon')} ${total - live} coming soon</span>` : ''}
        </p>
      </div>
      ${
        standalone
          ? ''
          : `<button class="pill index__close" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Back to the hall</button>`
      }
    </header>
    <div class="index__body${plan ? '' : ' index__body--solo'}">
      ${
        plan
          ? `<figure class="plan">
              <div class="plan__stage" style="--peek:${((2 * plan.inner * 0.6) / plan.outer / 2.36) * 100}%">
                ${planSvg(plan, projects)}
                <div class="plan__peek" aria-hidden="true">
                  <span class="peek__frame"><img alt="" decoding="async" /></span>
                  <span class="peek__title"></span>
                  <span class="peek__sub"></span>
                </div>
              </div>
              <figcaption class="plan__cap">Click a number to walk there${plan.slots > plan.works ? `. Every work hangs ${plan.slots / plan.works === 2 ? 'twice' : `${plan.slots / plan.works} times`} around the ring` : ''}${plan.wings.length > 1 ? ', and each wing is shaded in its colour' : ''}</figcaption>
            </figure>`
          : ''
      }
      <div class="wings">
        ${WINGS.map((wing) => {
          const works = projects.map((p, i) => ({ p, i })).filter(({ p }) => p.wing === wing.id)
          if (!works.length) return ''
          return `
      <section class="wing wing--${wing.id}" aria-labelledby="wing-${wing.id}">
        <h3 class="wing__head" id="wing-${wing.id}"><span class="wing__swatch" style="background:${wing.tint}" aria-hidden="true"></span><span class="wing__name">${wing.name}</span><span class="wing__about">${wing.about}, ${works.length}</span></h3>
        <ol class="works">
        ${works
          .map(({ p, i }) => {
            const repo = repoInfo(p)
            return `
          <li class="work${p.url ? '' : ' work--soon'}" style="--d:${i}" data-pi="${i}">
            <button class="work__open" type="button" data-pi="${i}" aria-label="Open ${esc(p.title)}">
              <span class="work__media"><img src="${posterSrc(p)}" alt="" loading="lazy" decoding="async" /></span>
              <span class="work__num">${pad(i + 1)}</span>
              <span class="work__text">
                <span class="work__title">${p.title}</span>
                <span class="work__kicker">${p.kicker}</span>
                <span class="work__status" data-status="${i}"></span>
              </span>
            </button>
            ${
              repo
                ? `<a class="work__gh" href="${repo.url}" target="_blank" rel="noopener" aria-label="${p.title} on GitHub${repo.team ? ' (team repo)' : ''}" title="github.com/${repo.path}">${GITHUB_ICON}</a>`
                : ''
            }
          </li>`
          })
          .join('')}
        </ol>
      </section>`
        }).join('')}
        ${arenaSection(competitions, projects.length)}
        ${toolboxSection(toolboxWorks, projects.length + arenaWorks.length)}
      </div>
    </div>
  `
  document.body.appendChild(root)
  // the packs' lettering needs the web font
  document.fonts.load('800 40px Archivo').finally(() => {
    root.querySelectorAll('[data-snack]').forEach((c) => drawSnack(c, toolboxWorks.find((p) => p.slug === c.dataset.snack)))
  })

  let isOpen = false
  let sites
  const imgOf = (pi) => root.querySelector(`.work__open[data-pi="${pi}"] img`)
  const rectOf = (pi) => {
    const r = imgOf(pi).getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }
  const listeners = []

  function renderStatus() {
    root.querySelectorAll('.work__status[data-status]').forEach((el) => {
      const info = statusInfo(projects[+el.dataset.status], sites)
      el.innerHTML = `${statusDot(info.state)}<span>${info.label}</span>`
    })
    root.querySelectorAll('[data-room-status]').forEach((el) => {
      const info = statusInfo(roomWorks.find((p) => p.slug === el.dataset.roomStatus), sites)
      el.innerHTML = `${statusDot(info.state)}<span>${info.label}</span>`
    })
    root.querySelectorAll('.plan__status').forEach((el) => {
      el.setAttribute('fill', STATUS_COLORS[statusInfo(projects[+el.dataset.status], sites).state])
    })
  }
  renderStatus()

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
  const stage = root.querySelector('.plan__stage')
  const peek = root.querySelector('.plan__peek')

  // the work you're standing at, from the gallery's current frame
  const herePi = () => {
    if (!plan || gallery.currentSlot === undefined) return null
    const at = plan.positions.find((q) => q.slot === gallery.currentSlot)
    return at ? at.pi : null
  }

  // the middle of the map shows one work: the one under the pointer, else where you're standing
  let shown = null
  let turning = null
  function paintPeek(pi) {
    const p = projects[pi]
    peek.querySelector('img').src = posterSrc(p)
    peek.querySelector('.peek__title').textContent = p.title
    peek.querySelector('.peek__sub').textContent = pi === herePi() ? 'You are here' : `No. ${pad(pi + 1)}, ${p.kicker}`
  }
  function showPeek(pi) {
    if (!peek) return
    if (pi === null) pi = herePi()
    if (pi === null || pi === shown) return
    const first = shown === null
    shown = pi
    peek.classList.toggle('is-here', pi === herePi())
    const frame = peek.querySelector('.peek__frame')
    if (first || reduced || !frame.animate) return paintPeek(pi)
    // turn the picture on its hook: out edge-on, swap, back in
    if (turning) return
    turning = frame.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], { duration: 130, easing: 'ease-in' })
    turning.onfinish = () => {
      paintPeek(shown)
      frame.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      turning = null
    }
  }

  // hovering a work lights up its spots on the plan, and the other way round
  function highlight(pi) {
    root.querySelectorAll('[data-pi]').forEach((el) => el.classList.toggle('is-lit', pi !== null && +el.dataset.pi === pi))
    showPeek(pi)
  }

  // the map tips toward the pointer like a sheet picked up off a table; the picture floats above it
  if (stage && fine && !reduced) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      stage.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`)
      stage.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`)
    })
    stage.addEventListener('pointerleave', () => {
      stage.style.setProperty('--ry', '0deg')
      stage.style.setProperty('--rx', '0deg')
    })
  }

  // each thumbnail leans toward the pointer, like a small frame tilted in the hand
  if (fine && !reduced) {
    root.addEventListener('pointermove', (e) => {
      const btn = e.target.closest('.work__open')
      if (!btn) return
      const media = btn.querySelector('.work__media')
      const r = media.getBoundingClientRect()
      const x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5))
      const y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5))
      media.style.setProperty('--ry', `${(x * 22).toFixed(2)}deg`)
      media.style.setProperty('--rx', `${(-y * 16).toFixed(2)}deg`)
    })
    root.addEventListener('pointerout', (e) => {
      const btn = e.target.closest('.work__open')
      if (!btn || btn.contains(e.relatedTarget)) return
      const media = btn.querySelector('.work__media')
      media.style.removeProperty('--ry')
      media.style.removeProperty('--rx')
    })
  }
  root.addEventListener('pointerover', (e) => {
    const el = e.target.closest('.work[data-pi], .plan__spot')
    highlight(el ? +el.dataset.pi : null)
  })
  root.addEventListener('pointerleave', () => highlight(null))
  root.addEventListener('focusin', (e) => {
    const el = e.target.closest('.work[data-pi]')
    highlight(el ? +el.dataset.pi : null)
  })

  function showHere() {
    const here = root.querySelector('.plan__here')
    if (!here || gallery.currentSlot === undefined) return
    const spot = root.querySelector(`.plan__spot[data-slot="${gallery.currentSlot}"]`)
    if (!spot) return
    here.setAttribute('transform', spot.getAttribute('transform'))
    here.hidden = false
    shown = null
    showPeek(null)
  }

  function open() {
    if (isOpen) return
    isOpen = true
    showHere()
    root.classList.add('is-open')
    document.documentElement.classList.add('index-open')
    gallery.setCovered?.(true, 'index')
    gallery.setInteractive(false)
    hud.setVisible(false)
    listeners.forEach((fn) => fn(true))
    const first = root.querySelector('.work__open')
    if (first && !standalone) setTimeout(() => first.focus({ preventScroll: true }), 50)
  }

  function close() {
    if (!isOpen || standalone) return
    isOpen = false
    root.classList.remove('is-open')
    document.documentElement.classList.remove('index-open')
    gallery.setCovered?.(false, 'index')
    gallery.setInteractive(true)
    hud.setVisible(true)
    listeners.forEach((fn) => fn(false))
  }

  function openProject(pi) {
    imgOf(pi).scrollIntoView({ block: 'nearest' })
    // keep the gallery in sync so closing the index lands on the same work
    gallery.goToProject(pi)
    getDetail().open(pi, {
      fromRect: rectOf(pi),
      returnRect: (cur) => {
        imgOf(cur).scrollIntoView({ block: 'nearest' })
        return rectOf(cur)
      },
    })
  }

  function walkTo(pi) {
    close()
    gallery.goToProject(pi)
  }

  root.addEventListener('click', (e) => {
    const roomBtn = e.target.closest('[data-room]')
    if (roomBtn) return onRoom(roomBtn.dataset.room, roomBtn.dataset.slug)
    const btn = e.target.closest('.work__open')
    if (btn) return openProject(+btn.dataset.pi)
    const spot = e.target.closest('.plan__spot')
    if (spot) return walkTo(+spot.dataset.pi)
    if (e.target.closest('.index__close')) close()
  })
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen || standalone || getDetail().isOpen) return
    e.preventDefault() // this press only puts the map away; the next one leaves the hall
    close()
  })

  if (standalone) open()

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    openProject,
    get isOpen() {
      return isOpen
    },
    onChange(fn) {
      listeners.push(fn)
    },
    setSites(s) {
      sites = s
      renderStatus()
    },
  }
}
