# sliding_url — Steven Widinata, Collected Works

![The foyer at night: the Studio's doorway in the middle, the Arena's cobalt pixel door on the right, the Toolbox's red vending machine on the left, and beyond it a marble statue carrying a TV in front of a window onto a moonlit sea](docs/foyer.jpg)

![The Arena: the word written in thick 3D letters with a rocket circling it, four pixel folders floating over a small planet with a cat and a dog in space helmets](docs/arena.jpg)

![The Toolbox: a box of Recallzy flashcard biscuits held up in front of the vending machine, with the project's page beside it](docs/toolbox.jpg)

A 3D museum that doubles as a directory of all my projects. Walk through a doorway into a curved hall where every project hangs on the walls, step up to a work, then visit the live site or read its code.

## Features

- **Doorway entrance**: a museum at night. Tall arched windows look out on a moonlit sea, the roof is glass, and real lights (the moon, two chandeliers, the television) light deep blue plaster, veined marble and a polished chequered floor. Brass letters name the show above a classical doorway; through it you see No. 01, and Enter walks you into the Studio. Move the pointer and you lean, so the windows and the statue slide past each other. On a phone the view looks around by itself.
- **The statue**: in the bay on the far left, a 3D scan of Harriet Hosmer's *Zenobia in Chains* carries an old television on her head, and around the pedestal turns a carousel of every work in small brass frames. The frame passing the front is the one on the TV, which plays that work's recording, flicks to static between channels and tints the light around it with the picture's colour. Point at a frame and the carousel stops, the TV tunes to it and a label names it; click a frame (or the TV) to walk straight to that work, in the hall, on the Arena's desktop or in the Toolbox's machine.
- **The Toolbox's door**: to the left, the vending machine itself stands in the wall with its shelves lit. Picking it walks you up to the glass, to the exact spot where the Toolbox begins. The rooms behind the side doors are built while you stand in the foyer, so they open without a pause.
- **The Arena's door**: to the right, an opening onto the Arena's cobalt sky in a cream frame with stepped pixel corners, under a lit pixel sign. Inside, a pixel mural (a rocket, a satellite, a UFO) over a cream desk with a pixel cat, a trophy and a monitor showing the Arena. Picking it walks you in and sits you down until the screen fills the view, then the real desktop takes over.
- **The hall** (Three.js): a ring-shaped picture gallery with no end, under a glass vault, with marble ribs, a diamond marble floor, and olive trees, benches and urns between the works. Works hang zig-zag on the inner and outer painted walls, each in a gold frame with a white mat under a brass picture light. Clouds pass over in the light theme and stars in the dark one. Scroll, swipe up, drag or use ↑ ↓ to walk; you stop softly at each work, and phones lean toward it. A project page hangs its work on the same painted wall.
- **Three rooms, three doors**: the main door opens on the **Studio**, the hall of everything I built. The door on the right opens on the **Arena**, the works built for competitions, and the one on the left on the **Toolbox**, the tools I built to help me work. Esc in any of them puts away whatever is open, then brings you back to the entrance.
- **The Arena**: the desk of [Game Finder](https://github.com/StevenWidinata/game-finder) with the gravity switched off. Each competition is a solid pixel folder floating in a dithered cobalt sky, with its project's screenshot sticking out; the flap lifts under the pointer. The word "arena" is written in the air stroke by stroke with a rocket circling it, and a cat and a dog in space helmets hop along a small planet at the bottom. Folders, trophy, coin, gamepad and the rest can be dragged, thrown and bounced off each other. A folder opens a window in its competition's colour: a loop of the live site (with a pause button), live status, **Visit site** and **View code**. Windows drag by their title bar, minimise to the bar on top and follow the address, so `/#arena` and `/#arena/trustped` open straight from the entrance. The **arena** menu lists every project, arrow keys move between folders, and Esc closes the menu, then the front window, then goes back to the entrance. On phones windows become full-height sheets; without WebGL the same desk is drawn flat.
- **The Toolbox** (`/#toolbox`): the tools I built to help me work, sold from a red vending machine. Each project is a snack that hints at what it does: gummies shaped like game pieces, an energy drink, flashcard biscuits, a chocolate bar to share, a tube of squeezy grade candy, a takeout pail of fortune cookies. Click one or type its code; the coil turns, it drops, and its page opens beside it like the back of the pack, with a loop of the site, live status, **Visit site** and **View code**. Works from the keyboard, and as a flat shelf without WebGL.
- **Wall label dock**: at the bottom of the hall, a paper wall label with a brass number plate names the work in front of you and turns over like a departures-board flap as you walk to the next one. Under it, one stop per work (hover for its name, click to walk there); either side, arrows that name the work they lead to.
- **Step up to a work**: the camera turns to face it and walks up close, then the frame lifts off the wall into a viewing room: the work lands in a gilt frame with a white mat under a picture light, and leans toward the pointer. Its label reads like a museum's (Medium, Address, Source), with **Visit the site** and **View code** (GitHub). The arrows (or ← →) swing the frame out like a door and the next work in. Links to a work (`/#glitch_type`) take you through the door straight to it, and Esc turns you back at any point, even while the page is still opening.
- **Mascots** beside the Studio's works that have one (Shift, Lyso, Mewy, the Sketchy raccoon, Pip, Ping, Reelo and Whiff the skunk): walk up to a work and its mascot greets you in its own way, point at one for its name, click it to see it again. They blink and keep turning to face you.
- **Brass nameplates** under every work: the name engraved, its number and a live status dot, with a glint that moves as you walk past.
- **Living artworks**: the current work plays a short muted loop of the real site.
- **Live status** from `/api/status`, which pings every site server-side (retries once, cached 60 s).
- **Index**: a visitor's map of the hall showing every frame and where you're standing; click a number to walk there. The map tips toward the pointer, and the work you hover (or the one you're standing at) hangs framed in the middle of the ring. Beside it, every work grouped by room: Studio works in small gilt frames with brass number plates, Arena works sticking out of pixel folders in their competition's colour on a patch of the Arena's sky, each leaning toward the pointer, with GitHub links. It's also the whole site when WebGL isn't available.
- **Ctrl/⌘+K search**.
- **Day / night** themes (remembered; `T` toggles).
- **Generative soundtrack**: original ambient music synthesised live with the Web Audio API, so there's no copyright to worry about (`M` mutes).
- **Tilt to look** on phones.
- Respects `prefers-reduced-motion`, and on slow GPUs softens the floor reflection first, then the resolution, and only then drops the reflection. What you cannot see (the far side of the ring, the foyer from the hall, the hall behind an open page) is not drawn.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also serves /api/status locally)
npm run build
npm run preview
```

## Add or update a project

1. Edit `src/projects.js`. Give the project a `wing`: `studio` (hangs in the hall) or `arena` (built for a competition; also set `competition`, which names its folder on the Arena's desktop) or `toolbox` (a tool that helps me work; also set `code`, its slot in the vending machine from A1 to C3, and give it a snack in `src/toolboxArt.js`, or it gets a plain box). When a "Coming soon" project goes live, paste its URL into `url`. Set `github` to `owner/repo`.
2. Run `npm run capture` (or `npm run capture <slug>`) to take a fresh screenshot and video loop into `public/posters/`. Needs `npx playwright install chromium ffmpeg` once. Sites that need clicks first (TrustPed runs an example analysis, Acel Academy logs in, Trasher scans a can through a stand-in camera) have steps in `scripts/capture.mjs`; demo logins go in `.env.local` (`ACEL_DEMO_EMAIL`, `ACEL_DEMO_PASSWORD`, `ML_DEMO_USERNAME`, `ML_DEMO_PASSWORD`), which is never committed. Set `ML_CAPTURE_URL` (or any `<SLUG>_CAPTURE_URL`) to record a copy running on this computer instead of the live site.
3. A Studio work can have a `mascot`: its line in `CAST` (`src/mascots.js`) and a sheet of poses in `public/mascots/<id>.webp`, 256 px squares in rows of up to four: standing, blinking, then the poses its greeting uses. Feet sit 8 px above the bottom of each square. Leave the edges' colour in the clear pixels (WebP `exact`), or they get a dark rim when small.
4. Commit and push.

## Stack

Vite · vanilla JS · Three.js · Web Audio · a single Vercel Function (`api/status.js`).

## Credits

- Statue: *Zenobia in Chains* by Harriet Hosmer (c. 1859, Saint Louis Art Museum), scanned by Oliver Laric for [Three D Scans](https://threedscans.com). Reduced from 1.35 million triangles to 48,000.
- Television, floor and plaster: [Poly Haven](https://polyhaven.com), CC0. The maker's name on the set was replaced.
- Fonts: Archivo, Newsreader and Jersey 15, SIL Open Font License (texts in `src/fonts/`), served from this site.
- Title letters: Gentilis, from the fonts that ship with three.js.
