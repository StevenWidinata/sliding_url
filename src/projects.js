// Every project, in one of two wings.
// To take a "Coming soon" project live: paste its URL into `url`, then run `npm run capture`.
// `github` is "owner/repo"; repos not owned by StevenWidinata are shown as team repos.
// `wing` is one of the ids in WINGS below. Studio works hang in the 3D hall; Arena works are files
// on the Arena's desktop, in a folder per `competition` (required for them); Toolbox works are snacks
// in its vending machine, each at its own `code` (A1 to C3, required for them).
// `mascot` (Studio only) is the one who stands beside the work in the hall, from CAST in mascots.js.

/** The wings, each behind its own door in the foyer. `about` is the line under the name; `tint` is its colour. */
export const WINGS = [
  { id: 'studio', name: 'Studio', about: 'Things I built', tint: '#c39a5c' },
  { id: 'arena', name: 'Arena', about: 'Built for competitions', tint: '#2346e8' },
  { id: 'toolbox', name: 'Toolbox', about: 'Tools I built to help me work', tint: '#b8281f' },
]

/** The vending machine's slots, row by row. */
export const CODES = ['A', 'B', 'C'].flatMap((row) => [1, 2, 3].map((n) => row + n))

const works = [
  {
    slug: 'about_me',
    wing: 'studio',
    title: 'About Me',
    kicker: 'Personal site',
    year: 2026,
    description:
      'My personal website. A 3D star intro spells my name, then a scroll-driven journey from school to BINUS University, with project doors you can walk through.',
    tech: ['HTML', 'CSS', 'JavaScript', 'three.js'],
    url: 'https://steven-widinata.vercel.app',
    github: 'StevenWidinata/About-me',
  },
  {
    slug: 'gaming_devv',
    wing: 'toolbox',
    code: 'A1',
    title: 'Game Finder',
    kicker: 'Daily games directory',
    year: 2026,
    description:
      'A phone-friendly directory of 60+ daily web games like Wordle and Globle. Search by what a game is about, rate games into tier lists, and roll a random game you have not played today.',
    tech: ['HTML', 'CSS', 'JavaScript', 'PWA'],
    url: 'https://game-finder-beryl.vercel.app',
    github: 'StevenWidinata/game-finder',
  },
  {
    slug: 'glitch_type',
    wing: 'studio',
    mascot: 'shift',
    title: 'Glitch Type',
    kicker: 'Typing arcade',
    year: 2026,
    description:
      'A neon, glitch-themed typing trainer with arcade modes. Shoot down word asteroids from a black hole, repair corrupted transmissions, and pick modes with a claw machine.',
    tech: ['TypeScript', 'Vite', 'Canvas 2D', 'Web Audio', 'matter-js'],
    url: 'https://glitch-type.vercel.app',
    github: 'StevenWidinata/glitch_type',
  },
  {
    slug: 'lazy_devv',
    wing: 'toolbox',
    code: 'A3',
    title: 'Lazy Dev',
    kicker: 'One prompt. Every AI.',
    year: 2026,
    description:
      'Write one prompt and launch it into every AI tool at once. Includes prompt templates, enhancers, favorites, history and keyboard shortcuts.',
    tech: ['React', 'Vite', 'Tailwind CSS'],
    url: 'https://lazy-devv.vercel.app',
    github: 'StevenWidinata/lazy_devv',
  },
  {
    slug: 'lysogenic',
    wing: 'studio',
    mascot: 'lyso',
    title: 'Lysogenic',
    kicker: '3D game in a living body',
    year: 2026,
    description:
      'The download site for Lysogenic, a 3D exploration adventure where you play a germ inside a living body. Slip into cells, hide in them or burst them open, and spread through seven organs, each with its own rules and boss, before the body learns your shape. The page runs a live bloodstream behind it, and every download button switches on as its build ships.',
    tech: ['Unity', 'C#', 'HTML', 'CSS', 'GSAP'],
    url: 'https://lysogenic.vercel.app',
    github: 'StevenWidinata/Lysogenic',
  },
  {
    slug: 'mercusoar',
    wing: 'arena',
    competition: 'STACK 2026',
    title: 'Mercusoar',
    kicker: 'Lab help, no raised hands',
    year: 2026,
    description:
      'The download site for Mercusoar, a Windows app that puts a private help button on every university lab PC. A stuck student sends a Flare, the lab assistant sees which PC needs help, and classmates see nothing. The page is one 3D night sea: scroll to dive past the lighthouse into a school of fish, and click the water to send a Flare. Built for STACK 2026 with a team.',
    tech: ['React', 'TypeScript', 'three.js', 'React Three Fiber', 'Lenis'],
    url: 'https://mercusoar-web.vercel.app',
    github: 'StevenWidinata/mercusoar-web',
  },
  {
    slug: 'mewing_academy',
    wing: 'studio',
    mascot: 'mewy',
    title: 'Mewing Academy',
    kicker: 'Learning for kids',
    year: 2026,
    description:
      'An accessible learning playground for kids under 10. Kids answer quizzes by raising fingers in front of the camera (on-device AI), play memory games, and chat with Mewy the tutor. Built with a team.',
    tech: ['React', 'Express', 'MediaPipe', 'three.js'],
    url: 'https://mewing-academy-beta.vercel.app',
    github: 'StevenWidinata/Mewing-Academy',
  },
  {
    slug: 'recallzy',
    wing: 'toolbox',
    code: 'B2',
    title: 'Recallzy',
    kicker: 'AI study quizzes',
    year: 2026,
    description:
      'Upload PDFs, photos of notes, slides or text, and AI turns them into a quiz that explains every answer, right or wrong. Tracks weak topics and lets you retry mistakes.',
    tech: ['Next.js', 'TypeScript', 'Supabase', 'Gemini'],
    url: 'https://recallzy.vercel.app',
    github: 'StevenWidinata/recallzy',
  },
  {
    slug: 'sketchy',
    wing: 'studio',
    mascot: 'raccoon',
    title: 'Sketchy',
    kicker: 'Multiplayer drawing game',
    year: 2026,
    description:
      'A realtime drawing and guessing game for 2 to 20 friends. One player draws a word, everyone else races to guess it in chat. Share a 5-letter code and play in any browser, no sign-up. Every drawing replays as a timelapse at the end.',
    tech: ['React', 'TypeScript', 'Supabase Realtime', 'Vercel Functions', 'Canvas 2D'],
    url: 'https://sketchy-swart.vercel.app',
    github: 'StevenWidinata/sketchy',
  },
  {
    slug: 'xentinel',
    wing: 'studio',
    mascot: 'pip',
    title: 'Xentinel',
    kicker: 'Brain battle games',
    year: 2026,
    description:
      'Numeric, memory, logic and spatial brain battles hosted by Pip the penguin, 22 games in all. Play alone, pass one phone around, or have everyone join a room from their own phone. In English and Bahasa Indonesia.',
    tech: ['React', 'TypeScript', 'Vite', 'Zustand'],
    url: 'https://xentinel-ten.vercel.app',
    github: 'StevenWidinata/xentinel',
  },
  {
    slug: 'zero_signal',
    wing: 'studio',
    mascot: 'ping',
    title: 'Zero Signal',
    kicker: 'Retro arcade hub',
    year: 2026,
    description:
      'A hub of 17 arcade browser games (Connect Four, 2048, chess and more) with a retro arcade UI and cheat-proof leaderboards: the server replays every move.',
    tech: ['React', 'TypeScript', 'Rust', 'Axum', 'PostgreSQL'],
    url: 'https://zerosignal-three.vercel.app',
    github: 'StevenWidinata/ZeroSignal',
  },
  {
    slug: 'usaha_baru',
    wing: 'studio',
    title: 'Usaha Baru',
    kicker: 'Electronics shop website',
    year: 2026,
    description:
      'The website for Toko Usaha Baru, an electronics and spare-parts shop in Pasar Jatinegara, Jakarta, open since 1970. Browse the shelves by category, fill in an order note that goes straight to WhatsApp, and see whether the shop is open right now, with its pin on Google Maps.',
    tech: ['HTML', 'CSS', 'JavaScript', 'Vercel'],
    url: 'https://usaha-baru-mu.vercel.app',
    github: 'StevenWidinata/UB',
  },
  {
    slug: 'acel_academy',
    wing: 'arena',
    competition: 'Ureeka',
    title: 'Acel Academy',
    kicker: 'Online courses',
    year: 2026,
    description:
      'A course platform with an AI tutor, Acel, that guides you with hints and questions instead of handing out answers. Highlight any confusing line to ask about it, render maths with LaTeX, and let "Quiz me" test you at the end of a lesson. Built with a team.',
    tech: ['React', 'NestJS', 'Prisma', 'MySQL', 'Gemini'],
    url: 'https://acel-academy.vercel.app',
    github: 'moe-mj/ureeka-general-member-project',
  },
  {
    slug: 'streak_saver',
    wing: 'studio',
    mascot: 'reelo',
    title: 'Reelo',
    kicker: 'Android app',
    year: 2026,
    description:
      'An Android app that counts the reels you watch on TikTok, Shorts and Instagram, with a pixel mascot that gets tired the more you scroll. Set limits, curfews and focus sessions. Its download site always links the latest APK with a checksum. Built with a teammate.',
    tech: ['Kotlin', 'Android', 'Jetpack Compose'],
    url: 'https://stevenwidinata.github.io/reelo-site/',
    github: 'OneillAlim/reelo',
  },
  {
    slug: 'trustped',
    wing: 'arena',
    competition: 'COMPFEST UI',
    title: 'TrustPed',
    kicker: 'Fraud risk AI',
    year: 2026,
    description:
      'A machine-learning app that analyses an online store and estimates its fraud risk from price, review and store anomalies, with SHAP explanations and a Gemini summary.',
    tech: ['React', 'FastAPI', 'XGBoost', 'SHAP', 'Gemini'],
    url: 'https://trustped.vercel.app',
    github: 'moe-mj/acikiwir',
  },
  {
    slug: 'ladybite',
    wing: 'arena',
    competition: 'Tech League 2026',
    title: 'Ladybite',
    kicker: 'Leftover bread, rescued',
    year: 2026,
    description:
      'An app that helps small bakeries sell the bread left before closing, without cutting the price on the shelf. Staff photograph the display, AI counts what is left, and an agent called Pak Kum proposes a plan. Nothing goes live until the owner approves it, and buyers collect a surprise box with a QR code. Built for Tech League 2026 with a team.',
    tech: ['Expo', 'React Native', 'TypeScript', 'Supabase', 'Gemini'],
    url: 'https://ladybite.vercel.app',
    github: 'StevenWidinata/ladybite',
  },
  {
    slug: 'divido',
    wing: 'toolbox',
    code: 'C1',
    title: 'Divido',
    kicker: 'Split the bill from a photo',
    year: 2026,
    description:
      'Take a photo of the receipt after a meal with friends and Divido works out who owes what, with tax, service and discounts included. Tap who ate which dish, fix any line it misread, then share a link where friends pick what they ate and mark themselves as paid. In Bahasa Indonesia.',
    tech: ['Next.js', 'TypeScript', 'Supabase', 'Tesseract.js', 'Tailwind CSS'],
    url: 'https://divido-iota.vercel.app',
    github: 'StevenWidinata/divido',
  },
  {
    slug: 'trasher',
    wing: 'studio',
    mascot: 'whiff',
    title: 'Trasher',
    kicker: 'Garbage sorting station',
    year: 2026,
    description:
      'Hold a piece of garbage up to the camera and it flies into one of seven trucks, from organic to e-waste. The model was trained on about 15,000 garbage photos and runs entirely in the browser, so camera frames never leave the device. It learns from your corrections and works offline.',
    tech: ['React', 'TypeScript', 'ONNX Runtime Web', 'GSAP', 'IndexedDB'],
    url: 'https://trasher-seven.vercel.app',
    github: 'StevenWidinata/trasher',
  },
  {
    slug: 'v_grade',
    wing: 'toolbox',
    code: 'C3',
    title: 'Vgrade',
    kicker: 'College grade calculator',
    year: 2026,
    description:
      'Type in each assignment, mid and final score, and Vgrade works out the grade for every course, the IPS for each semester and the IPK overall. Add your own semesters and courses, or pick a grade and see what you need on the final. Squeeze the toothpaste tube and your courses come out as pills you can drag, throw and click, and each semester floods the page with its own colour. Sign in to keep your scores on every device. Friends can be worked out too, and their scores are never saved.',
    tech: ['React', 'TypeScript', 'Supabase', 'matter-js', 'Vite'],
    url: 'https://vgrade-one.vercel.app',
    github: 'StevenWidinata/v_grade',
  },
  {
    slug: 'workly',
    wing: 'toolbox',
    code: 'C2',
    title: 'Workly',
    kicker: 'Internship application tracker',
    year: 2026,
    description:
      'Every internship application is a stick of gum on a board that runs from Wishlist to Offer, with its deadline, interview and next step. Paste the posting\'s link and it fills in the company, role and closing date, and it reminds you to follow up after three quiet weeks. Bring your spreadsheet in, sign in to keep it on every device. In English and Bahasa Indonesia.',
    tech: ['React', 'TypeScript', 'Neon', 'Vercel Functions', 'Vite'],
    url: 'https://workly-id.vercel.app',
    github: 'StevenWidinata/workly',
  },
  {
    slug: 'ml',
    wing: 'toolbox',
    code: 'B3',
    title: 'ML Study Room',
    kicker: 'Private, needs a login',
    year: 2026,
    description:
      'My study room for data science competitions. A map of ten areas, with a rhino as the guide, leads through 91 lessons that each start with a story and something to play with. Then come twelve practice competitions with a scored submission box, and a lab where changing one setting shows how much of a score was luck. The site opens on its login page because it is my own; the recording shows the inside. In English and Bahasa Indonesia.',
    tech: ['Next.js', 'TypeScript', 'Three.js', 'Python', 'Tailwind CSS'],
    url: 'https://ml-ten-orcin.vercel.app',
    github: 'StevenWidinata/ml',
  },
]

const order = (p) => {
  const i = WINGS.findIndex((w) => w.id === p.wing)
  if (i < 0) throw new Error(`projects.js: ${p.slug} has no valid wing (${p.wing})`)
  return i
}

for (const p of works) if (p.wing === 'arena' && !p.competition) throw new Error(`projects.js: ${p.slug} is in the Arena but has no competition`)
for (const p of works) {
  if (p.wing !== 'toolbox') continue
  if (!CODES.includes(p.code)) throw new Error(`projects.js: ${p.slug} is in the Toolbox but has no valid code (${p.code})`)
  if (works.some((o) => o !== p && o.code === p.code)) throw new Error(`projects.js: two works share the Toolbox code ${p.code}`)
}

/** Every work, grouped by wing; inside a wing, works keep the order they're listed in above. */
export const allWorks = works.map((p, i) => [p, i]).sort((a, b) => order(a[0]) - order(b[0]) || a[1] - b[1]).map(([p]) => p)

/** The works hung in the 3D hall (the Studio), numbered in this order. */
export const projects = allWorks.filter((p) => p.wing === 'studio')

/** The Arena's works: files on its desktop. */
export const arenaWorks = allWorks.filter((p) => p.wing === 'arena')

/** The Toolbox's works: snacks in its vending machine, by code. */
export const toolboxWorks = allWorks.filter((p) => p.wing === 'toolbox').sort((a, b) => a.code.localeCompare(b.code))

/** The Arena's folders: one per competition, in the order their first work is listed. */
export const competitions = [...new Set(arenaWorks.map((p) => p.competition))].map((name) => ({
  name,
  works: arenaWorks.filter((p) => p.competition === name),
}))

/** The wing a work belongs to. */
export const wingOf = (p) => WINGS.find((w) => w.id === p.wing)
