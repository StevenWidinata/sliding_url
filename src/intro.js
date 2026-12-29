// Exhibition entrance over the live 3D foyer. The title is lettered on the foyer wall, so this layer
// only holds what the scene can't: the loading line, the Enter button and a title for screen readers.
// Enter walks you through the main door into the first wing; the other wings' doors can be
// clicked in the scene, or picked here (the only way on phones, where they sit outside the view).
export function createIntro({ manager, count, wings = [], linked = null, reducedMotion, onEnter, onReady = () => {} }) {
  const root = document.createElement('div')
  root.className = 'intro'
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', 'Entrance')
  const touch = matchMedia('(pointer: coarse)').matches
  // the wing Enter leads into: the first, unless the page was opened on a link into another
  const main = linked || wings[0]
  const others = wings.filter((w) => w !== main)
  const noteText = touch ? 'Sound on for the full experience' : 'Sound on · Esc leaves a room'
  root.innerHTML = `
    <h1 class="sr-only">Steven Widinata, collected works: an exhibition of ${count} projects</h1>
    <div class="intro__foot">
      <div class="intro__load" role="progressbar" aria-label="Loading the gallery" aria-valuemin="0" aria-valuemax="100">
        <span class="intro__bar"></span>
      </div>
      <button class="intro__enter" type="button" disabled>
        <span class="intro__enter-label">Hanging the works</span>
      </button>
      ${
        others.length
          ? `<p class="intro__wings">or go straight to ${others
              .map((w) => `<button class="intro__wing" type="button" data-wing="${w.id}" disabled>the ${w.name}</button>`)
              .join(' or ')}</p>`
          : ''
      }
      <p class="intro__note">${noteText}</p>
    </div>
  `
  document.body.appendChild(root)
  const bar = root.querySelector('.intro__bar')
  const load = root.querySelector('.intro__load')
  const btn = root.querySelector('.intro__enter')
  const label = root.querySelector('.intro__enter-label')

  let progress = 0
  const setProgress = (p) => {
    progress = Math.max(progress, p)
    bar.style.transform = `scaleX(${progress})`
    load.setAttribute('aria-valuenow', Math.round(progress * 100))
  }
  const shownAt = performance.now()
  let isReady = false
  let loaded = false // the pictures and models are in (or we've stopped waiting for them)
  let booted = false // there's something behind the button to walk into
  const ready = () => {
    loaded = true
    if (!booted) return
    setProgress(1)
    const delay = Math.max(0, 1300 - (performance.now() - shownAt))
    setTimeout(() => {
      if (isReady) return
      isReady = true
      root.classList.add('is-ready')
      btn.disabled = false
      root.querySelectorAll('.intro__wing').forEach((b) => (b.disabled = false))
      label.textContent = main ? `Enter the ${main.name}` : 'Enter the gallery'
      onReady()
    }, delay)
  }
  manager.onProgress = (_url, loaded, total) => setProgress(total ? loaded / total : 1)
  manager.onLoad = ready
  manager.onError = () => {} // a missing poster should never block the entrance
  // nothing queued (or very slow network): never trap the visitor
  setTimeout(() => !loaded && ready(), 9000)

  /** Leave the entrance through a wing's door (the main door when none is given). */
  const enter = (wing = null) => {
    if (!isReady || root.classList.contains('is-leaving')) return
    root.classList.add('is-leaving')
    onEnter(wing)
    setTimeout(() => root.remove(), reducedMotion ? 300 : 1900)
  }
  btn.addEventListener('click', () => enter(linked ? linked.id : null))
  root.querySelectorAll('.intro__wing').forEach((b) => b.addEventListener('click', () => enter(b.dataset.wing)))
  // Enter or Space anywhere on the entrance goes in, without stealing focus for a ring on load
  const onKey = (e) => {
    if (!document.body.contains(root)) return window.removeEventListener('keydown', onKey)
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === document.body) {
      e.preventDefault()
      enter(linked ? linked.id : null)
    }
  }
  window.addEventListener('keydown', onKey)

  return {
    el: root,
    enter,
    /** Everything behind the entrance works. `scene`: the 3D foyer is drawing, so let it show through. */
    booted({ scene }) {
      booted = true
      root.classList.toggle('has-scene', scene)
      if (loaded || !scene) ready()
    },
  }
}
