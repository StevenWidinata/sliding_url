import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// `npm run preview` sends the same security headers as Vercel, so a policy that breaks something shows up here first.
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
const everywhere = Object.fromEntries(headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]))

// Serve the Vercel function in /api locally too, so `npm run dev` and `npm run preview`
// behave like production without needing `vercel dev`.
function localApi() {
  const handler = (load) => async (req, res, next) => {
    try {
      const mod = await load()
      const response = await mod.GET(new Request(`http://localhost${req.url}`))
      res.statusCode = response.status
      response.headers.forEach((v, k) => res.setHeader(k, v))
      res.end(await response.text())
    } catch (err) {
      next(err)
    }
  }
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/status', handler(() => server.ssrLoadModule('/api/status.js')))
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/status', handler(() => import('./api/status.js')))
    },
  }
}

export default defineConfig({
  plugins: [localApi()],
  preview: { headers: everywhere },
  build: {
    chunkSizeWarningLimit: 900, // three.js is one big chunk; that's expected
  },
})
