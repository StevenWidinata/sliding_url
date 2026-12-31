// Captures a poster screenshot and a short scrolling video loop of every live project.
// Usage: npm run capture            (all live projects)
//        npm run capture recallzy   (only the given slugs)
import { chromium } from 'playwright'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { allWorks as projects } from '../src/projects.js'

const OUT = new URL('../public/posters/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const VIEW = { width: 1280, height: 800 }
const CLIP_SECONDS = 6

function findFfmpeg() {
  const root = process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'ms-playwright')
    : join(homedir(), '.cache', 'ms-playwright')
  const dir = existsSync(root) && readdirSync(root).find((d) => d.startsWith('ffmpeg-'))
  if (!dir) return null
  const exe = readdirSync(join(root, dir)).find((f) => f.startsWith('ffmpeg'))
  return exe ? join(root, dir, exe) : null
}

/** Seconds in a recording, read from what ffmpeg says about it. */
function videoLength(ffmpeg, file) {
  const said = spawnSync(ffmpeg, ['-i', file], { encoding: 'utf8' }).stderr
  const m = said.match(/Duration: (\d+):(\d+):([\d.]+)/)
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Per-site steps that run after the page loads, so the poster shows the app doing its job
// instead of an empty start screen.
const STEPS = {
  async about_me(page) {
    // the star name and solar system take ~10 s to settle before the tagline and button appear
    await sleep(6500)
  },
  async trasher(page) {
    // past the welcome window, wait for the 30 MB model, then scan a can so the poster shows a result
    await page.getByRole('button', { name: /start the camera/i }).click()
    await page.locator('.tv-screen[data-phase="detecting"]').waitFor({ timeout: 120000 })
    await page.waitForFunction(() => /CPU|GPU/.test(document.querySelector('.hud-tr')?.textContent ?? ''), null, { timeout: 120000 })
    await page.evaluate(() => window.__showItem(true))
    await page.locator('.session-row').first().waitFor({ timeout: 60000 })
    await sleep(3500)
  },
  async v_grade(page) {
    // squeeze a few courses out first, so the poster shows what the tube does
    for (let i = 0; i < 7; i++) {
      await page.locator('button.tube').click()
      await sleep(450)
    }
    await sleep(1800)
  },
  async trustped(page) {
    // analyse the site's own example store and film the result
    const input = page.locator('input').first()
    await input.pressSequentially('11111', { delay: 60 })
    const done = page.waitForResponse((r) => r.url().includes('/api/predict'), { timeout: 150000 })
    await page.getByRole('button', { name: /analisis/i }).click()
    await done
    await sleep(2000)
  },
  async ml(page) {
    // behind a login: pull the lamp's cord, sign in, and film the home page's scroll story
    const { ML_DEMO_USERNAME: username, ML_DEMO_PASSWORD: password } = process.env
    if (!username || !password) throw new Error('needs ML_DEMO_USERNAME and ML_DEMO_PASSWORD (and ML_CAPTURE_URL for a local copy)')
    await page.getByRole('button', { name: /turn on the lamp/i }).press('Enter')
    await page.fill('input[autocomplete=username]', username)
    await page.fill('input[type=password]', password)
    await page.keyboard.press('Enter')
    await page.waitForURL((url) => url.pathname === '/', { timeout: 60000 })
    await page.waitForLoadState('networkidle').catch(() => {})
    await sleep(3000)
  },
  async acel_academy(page) {
    // everything is behind a login; use the demo account from .env.local (never committed)
    const { ACEL_DEMO_EMAIL: email, ACEL_DEMO_PASSWORD: password } = process.env
    if (!email || !password) {
      console.warn('\n  no ACEL_DEMO_EMAIL / ACEL_DEMO_PASSWORD in .env.local; capturing the login page')
      return
    }
    await page.fill('input[type=email]', email)
    await page.fill('input[type=password]', password)
    await page.click('button[type=submit]')
    await page.waitForURL(/dashboard/, { timeout: 60000 })
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.getByText(/opening your courses/i).waitFor({ state: 'hidden', timeout: 60000 })
    await sleep(2500)
  },
}

// Per-site preparation before the page loads.
const SETUP = {
  /** Workly keeps applications in the browser: start it with a board of sample applications. */
  async workly(page) {
    await page.addInitScript(() => {
      if (localStorage.getItem('workly.data.v1')) return
      const at = new Date(Date.now() - 9 * 86400000).toISOString()
      const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
      const rows = [
        ['Xendit', 'Software Engineer Intern', 'wishlist', day(30)], ['Ruangguru', 'Content Intern', 'wishlist', day(40)],
        ['Gojek', 'Backend Intern', 'ready', day(5)], ['Traveloka', 'UX Research Intern', 'submitted', day(2)],
        ['Grab', 'Data Analyst Intern', 'submitted', day(12)], ['Bukalapak', 'Product Intern', 'assessment', day(3)],
        ['Tokopedia', 'Data Intern', 'interviewing', day(9)], ['DANA', 'Mobile Intern', 'interviewing', day(14)],
        ['Shopee', 'PM Intern', 'offer', null], ['Blibli', 'QA Intern', 'rejected', null],
      ]
      const applications = rows.map(([company, role, status, deadline], i) => ({
        id: `sample-${i}`, company, role, status, term: 'Summer 2027', location: 'Jakarta', deadline, interviewAt: null,
        nextStep: '', nextStepDue: null, postingUrl: '', resumeLabel: '', notes: '', createdAt: at, updatedAt: at, statusChangedAt: at,
      }))
      localStorage.setItem('workly.data.v1', JSON.stringify({ version: 1, applications, events: [] }))
    })
  },
  /** Trasher needs a camera: give it a canvas showing an empty desk, and a can when __showItem(true) is called. */
  async trasher(page) {
    const can = readFileSync(new URL('./fixtures/can.jpg', import.meta.url)).toString('base64')
    await page.addInitScript((src) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
      const ctx = canvas.getContext('2d')
      const desk = ctx.createImageData(640, 480)
      let seed = 7
      for (let i = 0; i < desk.data.length; i += 4) {
        seed = (seed * 16807) % 2147483647
        const n = (seed % 12) - 6
        desk.data.set([92 + n, 88 + n, 82 + n, 255], i)
      }
      const item = new Image()
      item.src = src
      let showing = false
      window.__showItem = (on) => (showing = on)
      setInterval(() => {
        ctx.putImageData(desk, 0, 0)
        if (!showing || !item.naturalWidth) return
        const scale = 260 / Math.max(item.naturalWidth, item.naturalHeight)
        const [w, h] = [item.naturalWidth * scale, item.naturalHeight * scale]
        ctx.drawImage(item, 320 - w / 2, 240 - h / 2, w, h)
      }, 1000 / 30)
      const stream = canvas.captureStream(30)
      navigator.mediaDevices.getUserMedia = async () => stream.clone()
    }, `data:image/jpeg;base64,${can}`)
  },
}

// What happens during the recording, for sites with nothing to scroll.
const CLIPS = {
  async workly(page) {
    // point at the sticks in the pack one by one, each naming its application
    const sticks = page.locator('.pack__stick')
    const n = await sticks.count()
    for (let i = n - 1; i >= Math.max(0, n - 6); i--) {
      await sticks.nth(i).hover()
      await sleep(900)
    }
    await page.mouse.move(640, 600)
  },
  async v_grade(page) {
    // a semester floods the page with its colour and squeezes out a few of its courses,
    // then two made-up scores and a target grade show what the rest has to be
    await page.getByRole('button', { name: 'Semester 1', exact: true }).first().click()
    await sleep(600)
    for (let i = 0; i < 3; i++) {
      await page.locator('button.tube').click()
      await sleep(300)
    }
    const course = page.locator('.course').first()
    await course.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await sleep(1000)
    const scores = course.locator('.score input')
    await scores.nth(0).pressSequentially('92', { delay: 110 })
    await sleep(200)
    await scores.nth(1).pressSequentially('84', { delay: 110 })
    await sleep(300)
    await course.getByLabel('Aim for').selectOption('A')
  },
  async recallzy(page) {
    // lift the blue film off the notes, lay it back, then answer the sample question
    const grip = await page.getByRole('slider').boundingBox()
    const x = grip.x + grip.width / 2
    const y = grip.y + grip.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const drag = async (from, to, ms) => {
      const start = Date.now()
      for (let t = 0; t < 1; ) {
        t = Math.min(1, (Date.now() - start) / ms)
        await page.mouse.move(x, y + from + (to - from) * (0.5 - Math.cos(Math.PI * t) / 2))
        await sleep(12)
      }
    }
    await drag(0, 250, 1300)
    await sleep(300)
    await drag(250, 0, 900)
    await page.mouse.up()
    const answer = page.getByRole('button', { name: 'Amygdala' })
    await answer.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await sleep(1100)
    await answer.click()
  },
  async divido(page) {
    // light up what each friend ate, ending on the one the page starts with
    for (const name of ['Dini', 'Sasa', 'Bima', 'Raka']) {
      await sleep(1150)
      await page.getByText(name, { exact: true }).last().click()
    }
  },
  async trasher(page) {
    // take the can away, then hold it up again and let it fly into its truck
    await page.evaluate(() => window.__showItem(false))
    await page.locator('.tv-screen[data-phase="detecting"]').waitFor()
    await sleep(500)
    await page.evaluate(() => window.__showItem(true))
  },
}

// load KEY=value pairs from .env.local (for demo logins) without adding a dependency
try {
  const envFile = new URL('../.env.local', import.meta.url)
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2]
  }
} catch {}

async function smoothScroll(page, seconds) {
  // Glide down over most of the clip, then ease back up, so the loop is roughly seamless.
  await page.evaluate(async (ms) => {
    document.documentElement.style.scrollBehavior = 'auto' // a site's own smooth scrolling would fight the steps
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight)
    const dist = Math.min(max, innerHeight * 1.6)
    const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2
    const start = performance.now()
    await new Promise((done) => {
      const step = (now) => {
        const t = Math.min(1, (now - start) / ms)
        const y = t < 0.65 ? ease(t / 0.65) * dist : ease(1 - (t - 0.65) / 0.35) * dist
        scrollTo(0, y)
        t < 1 ? requestAnimationFrame(step) : done()
      }
      requestAnimationFrame(step)
    })
  }, seconds * 1000)
}

async function captureOne(browser, project, ffmpeg) {
  const tmp = join(tmpdir(), `sliding_url_${project.slug}_${Date.now()}`)
  const context = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 1,
    recordVideo: { dir: tmp, size: VIEW },
  })
  const page = await context.newPage()
  const url = process.env[`${project.slug.toUpperCase()}_CAPTURE_URL`] || project.url // a copy running on this computer
  const t0 = Date.now() // the recording starts with the page, which can take a while to open
  if (SETUP[project.slug]) await SETUP[project.slug](page)
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 })
  } catch {
    await page.goto(url, { waitUntil: 'load', timeout: 45000 })
  }
  await sleep(3500) // let intros/animations settle
  if (STEPS[project.slug]) await STEPS[project.slug](page)
  await page.screenshot({ path: join(OUT, `${project.slug}.jpg`), type: 'jpeg', quality: 82 })
  const startOffset = (Date.now() - t0) / 1000
  if (CLIPS[project.slug]) await Promise.all([CLIPS[project.slug](page), sleep(CLIP_SECONDS * 1000)])
  else await smoothScroll(page, CLIP_SECONDS)
  await sleep(200)
  const video = page.video()
  await context.close()
  const raw = await video.path()

  if (ffmpeg) {
    // on a busy computer the recording runs behind the clock: never start the clip too late to fill it
    const length = videoLength(ffmpeg, raw)
    if (length < CLIP_SECONDS) throw new Error(`the recording is only ${length} s long`)
    const start = Math.min(startOffset, length - CLIP_SECONDS)
    if (startOffset - start > 0.3) process.stdout.write(`(recording ${(startOffset - start).toFixed(1)} s behind) `)
    const out = join(tmp, 'clip.webm') // the old recording stays until the new one is whole
    execFileSync(ffmpeg, [
      '-y', '-loglevel', 'error',
      '-ss', start.toFixed(2), '-i', raw, '-t', String(CLIP_SECONDS),
      '-vf', 'scale=960:-2', '-an', '-c:v', 'libvpx-vp9', '-b:v', '700k', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1',
      out,
    ])
    copyFileSync(out, join(OUT, `${project.slug}.webm`))
  } else {
    renameSync(raw, join(OUT, `${project.slug}.webm`))
  }
  rmSync(tmp, { recursive: true, force: true })
}

const only = process.argv.slice(2)
const live = projects.filter((p) => p.url && (!only.length || only.includes(p.slug)))
mkdirSync(OUT, { recursive: true })
const ffmpeg = findFfmpeg()
if (!ffmpeg) console.warn('Playwright ffmpeg not found; videos will be untrimmed. Run: npx playwright install ffmpeg')

const browser = await chromium.launch()
for (const p of live) {
  process.stdout.write(`${p.slug.padEnd(16)} ${p.url} ... `)
  try {
    await captureOne(browser, p, ffmpeg)
    console.log('ok')
  } catch (err) {
    console.log('FAILED:', err.message.split('\n')[0])
  }
}
await browser.close()
