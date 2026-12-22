# sliding_url — Steven Widinata, Collected Works

![The foyer: the Studio's doorway, the Arena's door on the right, and on the left a marble statue carrying a TV in front of a window onto a moonlit sea](docs/foyer.jpg)

![The Arena's desktop with the STACK 2026 folder and the Mercusoar file open](docs/arena.jpg)

A 3D museum that doubles as a directory of all my projects. Walk through a doorway into a curved hall where every project hangs on the walls, step up to a work, then visit the live site or read its code.

## Features

- **Doorway entrance**: a museum at night. A tall arched window looks out on a moonlit sea, the roof is glass, and real lights (the moon, two chandeliers, the television) light deep blue plaster, veined marble and a polished chequered floor. Brass letters name the show above a classical doorway; through it you see No. 01, and Enter walks you into the Studio. Move the pointer and you lean, so the window and the statue slide past each other. On a phone the view looks around by itself.
- **The statue**: a 3D scan of Harriet Hosmer's *Zenobia in Chains* carries an old television on her head, and around the pedestal turns a carousel of every work in small brass frames. The frame passing the front is the one on the TV, which plays that work's recording, flicks to static between channels and tints the light around it with the picture's colour. Point at a frame and the carousel stops, the TV tunes to it and a label names it; click a frame (or the TV) to walk straight to that work, in the hall or on the Arena's desktop.
- **The Arena's door**: to the right, a steel-framed alcove under a lit red sign, with a desk and a monitor showing the Arena's desktop. Picking it walks you in and sits you down until the screen fills the view, then the real desktop takes over.
- **Curved museum hall** (Three.js): a ring-shaped hall with no end. Works hang zig-zag on recessed panels on the inner and outer walls, each in a slim gold frame with a white mat under a brass picture light, with a skylight, light beams, drifting dust, a brass picture rail, and brass inlays and a guide light in a polished marble floor. Scroll, swipe up, drag or use ↑ ↓ to walk; you stop softly at each work, and phones lean toward it.
- **Two wings, two doors**: the main door opens on the **Studio**, the hall of everything I built. The side door opens on the **Arena**, the works built for competitions, which is laid out as a retro lab computer of its own instead: chunky beveled plastic windows with red title bars and pixel-font titles over a dithered slate desktop. The screen powers on like an old monitor as you arrive. Each competition is a 3D manila folder (with its project's screenshot sticking out) whose flap lifts under the pointer and flips open on click, and its files fly out. A file plays a loop of the live site (with a pause button) beside the project, the competition, live status, **Visit site** and **View code**. Windows grow out of what opened them and fold back into it, lean toward the pointer, swing as you drag them by the title bar, minimise to a taskbar, and show their path (`Arena / STACK 2026 / Mercusoar`), whose folder you can click. The **Arena** menu on the taskbar lists every project. Clicks and windows make small sounds that follow the site's mute button. Arrow keys move between folders; on phones windows become full-height sheets. Reach it from its door, the Arena button, the Index or search; Esc closes the menu, then the front window, then leaves. The address follows the window in front, so links like `/#arena` and `/#arena/trustped` open the Arena (and that file) straight from the entrance.
- **Wall label dock**: at the bottom of the hall, a paper wall label with a brass number plate names the work in front of you and turns over like a departures-board flap as you walk to the next one. Under it, one stop per work (hover for its name, click to walk there); either side, arrows that name the work they lead to.
- **Step up to a work**: the camera turns to face it and walks up close, then the frame lifts off the wall into a viewing room: the work lands in a gilt frame with a white mat under a picture light, and leans toward the pointer. Its label reads like a museum's (Medium, Address, Source), with **Visit the site** and **View code** (GitHub). The arrows (or ← →) swing the frame out like a door and the next work in. Deep links work: `/#glitch_type`.
- **Brass nameplates** under every work: the name engraved, its number and a live status dot, with a glint that moves as you walk past.
- **Living artworks**: the current work plays a short muted loop of the real site.
- **Live status** from `/api/status`, which pings every site server-side (retries once, cached 60 s).
- **Index**: a visitor's map of the hall showing every frame and where you're standing; click a number to walk there. The map tips toward the pointer, and the work you hover (or the one you're standing at) hangs framed in the middle of the ring. Beside it, every work grouped by room: Studio works in small gilt frames with brass number plates, Arena works on the beige plastic of its computer, each leaning toward the pointer, with GitHub links. It's also the whole site when WebGL isn't available.
- **Ctrl/⌘+K search**.
- **Day / night** themes (remembered; `T` toggles).
- **Generative soundtrack**: original ambient music synthesised live with the Web Audio API, so there's no copyright to worry about (`M` mutes).
- **Tilt to look** on phones.
- Respects `prefers-reduced-motion`, and drops the floor reflection and resolution automatically on slow GPUs.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also serves /api/status locally)
npm run build
npm run preview
```

## Add or update a project

1. Edit `src/projects.js`. Give the project a `wing`: `studio` (hangs in the hall) or `arena` (built for a competition; also set `competition`, which names its folder on the Arena's desktop). When a "Coming soon" project goes live, paste its URL into `url`. Set `github` to `owner/repo`.
2. Run `npm run capture` (or `npm run capture <slug>`) to take a fresh screenshot and video loop into `public/posters/`. Needs `npx playwright install chromium ffmpeg` once. Sites that need clicks first (TrustPed runs an example analysis, Acel Academy logs in) have steps in `scripts/capture.mjs`; demo logins go in `.env.local` (`ACEL_DEMO_EMAIL`, `ACEL_DEMO_PASSWORD`), which is never committed.
3. Commit and push.

## Stack

Vite · vanilla JS · Three.js · Web Audio · a single Vercel Function (`api/status.js`).

## Credits

- Statue: *Zenobia in Chains* by Harriet Hosmer (c. 1859, Saint Louis Art Museum), scanned by Oliver Laric for [Three D Scans](https://threedscans.com). Reduced from 1.35 million triangles to 48,000.
- Television, floor and plaster: [Poly Haven](https://polyhaven.com), CC0. The maker's name on the set was replaced.
- Title letters: Gentilis, from the fonts that ship with three.js.
