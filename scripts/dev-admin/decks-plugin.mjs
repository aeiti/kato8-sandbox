/**
 * Dev-only Pitch Decks admin panel: a Vite middleware plugin for uploading
 * slide decks (.pptx/.ppt/.pdf) and website decks (a static site folder on
 * this Mac), and managing the passphrase-protected links that the pitch-decks
 * Worker (workers/pitch-decks/) serves at /d/<code>, one per deck.
 *
 * A separate panel like /__bios, built to the same conventions (same topbar,
 * same /api shape) and cross-linked from the other panels' headers.
 *
 * Reachable at http://localhost:5173/__decks during `npm run dev`.
 *
 * Unlike the other panels there's no Push: decks and links live in the
 * Worker's Cloudflare KV namespaces, never in this public repo. Every change
 * goes straight to KV through the Worker's wrangler login
 * (workers/pitch-decks/scripts/kv.mjs). Uploads are converted to JPEG slides
 * on this Mac first (scripts/convert.mjs; PowerPoint may open briefly). The
 * "Local" store is the one `wrangler dev` in workers/pitch-decks reads, for
 * trying things out.
 *
 * Stays out of production the same three structural ways as plugin.mjs:
 *   1. `apply: 'serve'`: never loaded for `vite build`.
 *   2. Lives in `scripts/`, outside `src/`, so it can't be bundled.
 *   3. `/__decks` is a dev-server HTTP route, not a React route.
 *
 * Requests whose Origin isn't this dev server are refused, so another
 * website open in the same browser can't drive these endpoints.
 *
 * Website folders are read straight from disk, so the panel only accepts
 * folders inside DECK_SITES_ROOT (default ~/GitHub/kato8-decks, the private
 * repo the sites live in), after resolving symlinks. Inside the folder,
 * kv.mjs skips dotfiles and refuses symlinks.
 *
 * Every KV call runs one at a time through a queue: the local store is a
 * SQLite file, and parallel wrangler calls fail with SQLITE_BUSY.
 *
 * Endpoints (all under /__decks; ?store=local|live, default live once
 * set up, local before):
 *   GET    /__decks                     → the panel UI (decks-admin.html)
 *   GET    /__decks/api/info            → { liveReady, liveUrl, localUrl, sitesRoot }
 *   GET    /__decks/api/data            → { decks: [summary], links: [link] }
 *   POST   /__decks/api/decks           → upload a new deck: raw file body,
 *                                         headers X-Filename, X-Title (both
 *                                         encodeURIComponent'd)
 *   POST   /__decks/api/decks/<id>      → upload a new version of a deck
 *                                         (same body/headers; every link
 *                                         to it shows the new slides)
 *   POST   /__decks/api/sites           → upload a new website deck
 *                                         { dir, title }; dir must be inside
 *                                         the sites root
 *   POST   /__decks/api/sites/<id>      → upload a website as a new version
 *                                         of a deck (either kind) { dir }
 *   PATCH  /__decks/api/decks/<id>      → rename { title }
 *   DELETE /__decks/api/decks/<id>      → delete the deck, its slides and links
 *   GET    /__decks/api/thumb/<id>.jpg?v=<version>
 *                                       → first slide or the site's own
 *                                         thumbnail, cached locally and
 *                                         fetched from the store if missing
 *                                         (404 if the deck has none)
 *   POST   /__decks/api/links           → new link { deck, code?, note, pass? }
 *                                         code: the address, /d/<code>;
 *                                         omitted, the deck's own id
 *                                         pass: a string chooses the
 *                                         passphrase, null makes a link that
 *                                         needs none; omitted generates one
 *   PATCH  /__decks/api/links/<code>    → change { note?, disabled?, pass? }
 *                                         pass: string sets, '' generates a
 *                                         new one, null removes it
 *   DELETE /__decks/api/links/<code>    → delete a link for good
 *   POST   /__decks/api/links/<code>/rename → { code } the new address
 *                                         (the old one stops working)
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UI_HTML = path.join(__dirname, 'decks-admin.html')
const WORKER_DIR = path.resolve(__dirname, '../../workers/pitch-decks')
const KV_MODULE = path.join(WORKER_DIR, 'scripts/kv.mjs')
const DECK_MODULE = path.join(WORKER_DIR, 'src/deck.js')

const MAX_UPLOAD = 80 * 1024 * 1024
const ACCEPTED = ['.pptx', '.ppt', '.pdf']
const VERSION_RE = /^[a-z0-9]{1,20}$/
const SITES_ROOT = process.env.DECK_SITES_ROOT || path.join(os.homedir(), 'GitHub', 'kato8-decks')

const tildify = (p) => {
  const home = os.homedir()
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p
}

/**
 * The real path of a website folder, or an error unless it's a folder
 * strictly inside the sites root (both sides with symlinks resolved, so a
 * link inside the root can't point out of it).
 */
function resolveSiteDir(input) {
  let dir = String(input ?? '').trim()
  if (!dir) throw new Error('Enter the website folder.')
  if (dir === '~' || dir.startsWith('~/')) dir = path.join(os.homedir(), dir.slice(1))
  let root
  try {
    root = fs.realpathSync(SITES_ROOT)
  } catch {
    throw new Error(`The sites folder ${tildify(SITES_ROOT)} doesn't exist (set DECK_SITES_ROOT to change it).`)
  }
  let real
  try {
    real = fs.realpathSync(path.resolve(root, dir))
  } catch {
    throw new Error(`No such folder: ${dir}`)
  }
  if (!real.startsWith(root + path.sep)) throw new Error(`Only folders inside ${tildify(SITES_ROOT)} can be uploaded.`)
  if (!fs.statSync(real).isDirectory()) throw new Error(`Not a folder: ${dir}`)
  return real
}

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

/** Stream the raw request body to `file`, refusing anything over MAX_UPLOAD. */
function saveBody(req, file) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0)
    if (declared > MAX_UPLOAD) return reject(new Error('That file is too large (80 MB limit).'))
    const out = fs.createWriteStream(file)
    let size = 0
    let failed = false
    const fail = (err) => {
      if (failed) return
      failed = true
      out.destroy()
      req.unpipe(out)
      req.resume()
      reject(err)
    }
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_UPLOAD) fail(new Error('That file is too large (80 MB limit).'))
    })
    req.on('error', fail)
    out.on('error', fail)
    out.on('finish', () => {
      if (failed) return
      if (size === 0) return reject(new Error('The upload was empty.'))
      resolve(size)
    })
    req.pipe(out)
  })
}

function header(req, name) {
  const v = req.headers[name]
  if (!v) return ''
  try {
    return decodeURIComponent(String(v))
  } catch {
    return String(v)
  }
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

// One KV operation at a time (see the header comment).
let queue = Promise.resolve()
function serial(fn) {
  const job = queue.then(fn)
  queue = job.catch(() => {})
  return job
}

export function devDecksAdmin() {
  return {
    name: 'kato8-dev-decks-admin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__decks', async (req, res, next) => {
        const [url, query = ''] = (req.url || '/').split('?')
        const params = new URLSearchParams(query)
        try {
          if (req.method === 'GET' && (url === '/' || url === '')) {
            res.setHeader('Content-Type', 'text/html')
            res.end(fs.readFileSync(UI_HTML, 'utf8'))
            return
          }
          if (!url.startsWith('/api/')) return next()
          if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin request refused' })

          const kv = await import(KV_MODULE)
          const { CODE_RE, DECK_ID_RE } = await import(DECK_MODULE)
          const liveReady = kv.liveConfigured()
          const store = params.get('store')
          const opts = { local: store ? store === 'local' : !liveReady }
          // Local links point at wrangler dev on the same machine as this server,
          // addressed the way the browser reached the panel (so they work from
          // a phone on the LAN too).
          const host = (req.headers.host || '').replace(/:\d+$/, '')
          if (host && host !== 'localhost') opts.localBase = `http://${host}:8787`

          if (req.method === 'GET' && url === '/api/info') {
            return sendJson(res, 200, { liveReady, liveUrl: kv.LIVE_URL, localUrl: kv.LOCAL_URL, sitesRoot: tildify(SITES_ROOT) })
          }

          if (req.method === 'GET' && url === '/api/data') {
            const data = await serial(async () => {
              const decks = await kv.listDecks(opts)
              const links = await kv.listLinks(opts)
              return { decks, links }
            })
            return sendJson(res, 200, data)
          }

          // Thumbnails are local files keyed by id + version. One missing here
          // (uploaded from another checkout) is fetched from the store once.
          const t = url.match(/^\/api\/thumb\/([^/]+)\.jpg$/)
          if (t && req.method === 'GET') {
            const version = params.get('v') || ''
            if (!DECK_ID_RE.test(t[1]) || !VERSION_RE.test(version)) return sendJson(res, 400, { error: 'bad thumbnail' })
            const file = await serial(() => kv.ensureThumb({ id: t[1], version }, opts)).catch((err) => {
              console.warn(`[decks] thumbnail for ${t[1]}: ${err.message}`)
              return null
            })
            if (!file) return sendJson(res, 404, { error: 'no thumbnail' })
            // A site's own thumbnail may be a PNG under the same name.
            const magic = Buffer.alloc(4)
            const fd = fs.openSync(file, 'r')
            fs.readSync(fd, magic, 0, 4, 0)
            fs.closeSync(fd)
            res.setHeader('Content-Type', magic.toString('hex') === '89504e47' ? 'image/png' : 'image/jpeg')
            res.setHeader('Cache-Control', 'private, max-age=86400')
            fs.createReadStream(file).pipe(res)
            return
          }

          const d = url.match(/^\/api\/decks(?:\/([^/]+))?$/)
          if (d) {
            const id = d[1]
            if (id && !DECK_ID_RE.test(id)) return sendJson(res, 400, { error: 'Not a deck id.' })

            if (req.method === 'POST') {
              const filename = path.basename(header(req, 'x-filename'))
              const ext = path.extname(filename).toLowerCase()
              if (!ACCEPTED.includes(ext)) {
                req.resume()
                return sendJson(res, 400, { error: 'Upload a .pptx, .ppt or .pdf file.' })
              }
              const title = header(req, 'x-title')
              if (!id && !title.trim()) {
                req.resume()
                return sendJson(res, 400, { error: 'A title is required (it\'s shown on the page).' })
              }
              const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kato8-deck-upload-'))
              try {
                const file = path.join(tmp, `upload${ext}`)
                await saveBody(req, file)
                const deck = await serial(() =>
                  kv.uploadDeck({ file, title: id ? undefined : title, deck: id, source: filename }, opts),
                )
                return sendJson(res, id ? 200 : 201, deck)
              } finally {
                fs.rmSync(tmp, { recursive: true, force: true })
              }
            }

            if (id && req.method === 'PATCH') {
              const { title } = await readJsonBody(req)
              return sendJson(res, 200, await serial(() => kv.renameDeck(id, title, opts)))
            }

            if (id && req.method === 'DELETE') {
              return sendJson(res, 200, await serial(() => kv.deleteDeck(id, opts)))
            }
          }

          const s = url.match(/^\/api\/sites(?:\/([^/]+))?$/)
          if (s && req.method === 'POST') {
            const id = s[1]
            if (id && !DECK_ID_RE.test(id)) return sendJson(res, 400, { error: 'Not a deck id.' })
            const { dir, title, kind } = await readJsonBody(req)
            if (!id && !String(title ?? '').trim()) return sendJson(res, 400, { error: 'A title is required (it\'s shown on the page).' })
            if (kind !== undefined && kind !== 'site' && kind !== 'game') {
              return sendJson(res, 400, { error: 'kind must be site or game.' })
            }
            const real = resolveSiteDir(dir)
            const deck = await serial(() =>
              kv.uploadSite({ dir: real, title: id ? undefined : title, deck: id, source: tildify(real), kind }, opts),
            )
            return sendJson(res, id ? 200 : 201, deck)
          }

          // POST /__decks/api/links/<code>/rename → the link at a new address
          const moved = url.match(/^\/api\/links\/([^/]+)\/rename$/)
          if (moved && req.method === 'POST') {
            if (!CODE_RE.test(moved[1])) return sendJson(res, 400, { error: 'Not a link code.' })
            const { code: next } = await readJsonBody(req)
            return sendJson(res, 200, await serial(() => kv.renameLink(moved[1], next, opts)))
          }

          const l = url.match(/^\/api\/links(?:\/([^/]+))?$/)
          if (l) {
            const code = l[1]
            if (code && !CODE_RE.test(code)) return sendJson(res, 400, { error: 'Not a link code.' })

            if (!code && req.method === 'POST') {
              const body = await readJsonBody(req)
              const { deck, code: chosen, note } = body
              if (!DECK_ID_RE.test(deck ?? '')) return sendJson(res, 400, { error: 'Not a deck id.' })
              // Each omitted field falls back to addLink's own default: the
              // deck's id for the address, a generated passphrase.
              const made = { deck, note, ...(chosen ? { code: chosen } : {}), ...('pass' in body ? { pass: body.pass } : {}) }
              return sendJson(res, 201, await serial(() => kv.addLink(made, opts)))
            }

            if (code && req.method === 'PATCH') {
              const body = await readJsonBody(req)
              const changes = {}
              for (const k of ['note', 'disabled', 'pass']) if (k in body) changes[k] = body[k]
              return sendJson(res, 200, await serial(() => kv.updateLink(code, changes, opts)))
            }

            if (code && req.method === 'DELETE') {
              await serial(() => kv.removeLink(code, opts))
              return sendJson(res, 200, { removed: code })
            }
          }

          sendJson(res, 404, { error: 'unknown endpoint' })
        } catch (err) {
          if (!res.headersSent) sendJson(res, 400, { error: String(err && err.message ? err.message : err) })
        }
      })
    },
  }
}
