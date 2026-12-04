/**
 * Dev-only Pitch Decks admin panel: a Vite middleware plugin for creating,
 * copying, switching off and deleting the unlisted investor deck links that
 * the pitch-decks Worker (workers/pitch-decks/) serves.
 *
 * A separate panel like /__bios, built to the same conventions (same topbar,
 * same /api shape) and cross-linked from the other panels' headers.
 *
 * Reachable at http://localhost:5173/__decks during `npm run dev`.
 *
 * Unlike the other panels there's no Push: the links live in the Worker's
 * Cloudflare KV namespace, never in this public repo. Every change goes
 * straight to KV through the Worker's wrangler login
 * (workers/pitch-decks/scripts/kv.mjs). The "Local" store is the one
 * `wrangler dev` in workers/pitch-decks reads, for trying things out.
 *
 * Stays out of production the same three structural ways as plugin.mjs:
 *   1. `apply: 'serve'`: never loaded for `vite build`.
 *   2. Lives in `scripts/`, outside `src/`, so it can't be bundled.
 *   3. `/__decks` is a dev-server HTTP route, not a React route.
 *
 * Requests whose Origin isn't this dev server are refused, so another
 * website open in the same browser can't drive these endpoints.
 *
 * Endpoints (all under /__decks; ?store=local|live, default live once
 * set up, local before):
 *   GET    /__decks                → the panel UI (decks-admin.html)
 *   GET    /__decks/api/info       → { liveReady, liveUrl, localUrl }
 *   GET    /__decks/api/decks      → [{ code, url, title, slides, note, disabled, created }]
 *   POST   /__decks/api/decks      → create a link { slides, title, note }
 *   PATCH  /__decks/api/decks/<c>  → change { title?, note?, slides?, disabled? }
 *   DELETE /__decks/api/decks/<c>  → delete a link for good
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UI_HTML = path.join(__dirname, 'decks-admin.html')
const KV_MODULE = path.resolve(__dirname, '../../workers/pitch-decks/scripts/kv.mjs')

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function readJsonBody(req, maxBytes = 20_000) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > maxBytes) reject(new Error('body too large'))
    })
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {})
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

/** Only the panel itself (same host) may call the API. */
function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return req.method === 'GET'
  try {
    return new URL(origin).host === req.headers.host
  } catch {
    return false
  }
}

export function devDecksAdmin() {
  return {
    name: 'kato8-dev-decks-admin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__decks', async (req, res, next) => {
        const [url, query = ''] = (req.url || '/').split('?')
        try {
          if (req.method === 'GET' && (url === '/' || url === '')) {
            res.setHeader('Content-Type', 'text/html')
            res.end(fs.readFileSync(UI_HTML, 'utf8'))
            return
          }
          if (!url.startsWith('/api/')) return next()
          if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin request refused' })

          const kv = await import(KV_MODULE)
          const liveReady = kv.liveConfigured()
          const store = new URLSearchParams(query).get('store')
          const opts = { local: store ? store === 'local' : !liveReady }
          // Local links point at wrangler dev on the same machine as this server,
          // addressed the way the browser reached the panel (so they work from
          // a phone on the LAN too).
          const host = (req.headers.host || '').replace(/:\d+$/, '')
          if (host && host !== 'localhost') opts.localBase = `http://${host}:8787`

          if (req.method === 'GET' && url === '/api/info') {
            return sendJson(res, 200, { liveReady, liveUrl: kv.LIVE_URL, localUrl: kv.LOCAL_URL })
          }

          if (url === '/api/decks') {
            if (req.method === 'GET') return sendJson(res, 200, await kv.listDecks(opts))
            if (req.method === 'POST') {
              const { slides, title, note } = await readJsonBody(req)
              return sendJson(res, 201, await kv.addDeck({ slides, title, note }, opts))
            }
          }

          const m = url.match(/^\/api\/decks\/([^/]+)$/)
          if (m) {
            if (req.method === 'PATCH') {
              const body = await readJsonBody(req)
              const changes = {}
              for (const k of ['title', 'note', 'slides', 'disabled']) if (k in body) changes[k] = body[k]
              return sendJson(res, 200, await kv.updateDeck(m[1], changes, opts))
            }
            if (req.method === 'DELETE') {
              await kv.removeDeck(m[1], opts)
              return sendJson(res, 200, { removed: m[1] })
            }
          }

          sendJson(res, 404, { error: 'unknown endpoint' })
        } catch (err) {
          sendJson(res, 400, { error: String(err && err.message ? err.message : err) })
        }
      })
    },
  }
}
