/**
 * Dev-only admin panel — a Vite middleware plugin that lets you edit the
 * home-page listings (Browse / Pages / Experiments), the component
 * preview library (name, slug, status, description, and — for components
 * vendored in this repo — their actual source), AND the crowdfunding
 * games (add / edit / delete / reorder), then push to the live site from
 * a browser UI.
 *
 * Reachable at http://localhost:5173/__admin during `npm run dev`.
 *
 * How it stays out of production (three structural guards, no env checks):
 *   1. `apply: 'serve'` — Vite only loads this plugin for `vite` / dev,
 *      never for `vite build`.
 *   2. It lives in `scripts/`, outside `src/`, so it can't be imported
 *      into the app bundle.
 *   3. `/__admin` is a dev-server HTTP route, not a React route — the
 *      built SPA has no knowledge of it.
 *
 * Endpoints (all under /__admin):
 *   GET  /__admin                     → the manager UI (index.html)
 *   GET  /__admin/api/info            → { branch, isMain }
 *   GET  /__admin/api/data            → { sections, pages, decks, experiments, components, crowdfunding }
 *   PUT  /__admin/api/block/<name>    → rewrite one home-listing array
 *   POST /__admin/api/components      → rewrite previewEntries (+ slug renames)
 *   GET  /__admin/api/source?name=<n> → read one component's source file
 *   PUT  /__admin/api/source          → write one vendored component's source
 *   GET  /__admin/api/file?path=<p>   → read one src/pages/*.jsx page source
 *   PUT  /__admin/api/file            → write one src/pages/*.jsx page source
 *   POST /__admin/api/pages/create    → scaffold a page file + wire its route
 *   PUT  /__admin/api/crowdfunding    → rewrite crowdfundingGames (+ SEO slug list)
 *   GET  /__admin/api/routes          → App.jsx page routes + where each is listed / has SEO
 *   POST /__admin/api/upload          → save an uploaded image under public/assets/sandbox
 *   POST /__admin/api/publish         → commit + push the managed files
 *
 * Push commits ONLY the files this panel manages (home listings, the
 * preview entries + registry, vendored component source, page source under
 * src/pages, the App.jsx route table, the crowdfunding games data + its SEO
 * slug list, and uploaded images under public/assets/sandbox) and pushes the current branch to origin. On `main`
 * (the normal case) that triggers the Pages deploy; on any other branch it
 * reports that you need to merge to main. It never force-pushes and never
 * touches unmanaged files.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UI_HTML = path.join(__dirname, 'index.html')

const HOME_FILE = 'src/data/homeSections.js'
const ENTRIES_FILE = 'src/previews/entries.js'
const REGISTRY_FILE = 'src/previews/registry.jsx'
const APP_FILE = 'src/App.jsx'
const PAGES_DIR = 'src/pages'
const ASSETS_DIR = 'public/assets/sandbox'
const ENTRIES_ANCHOR = 'export const previewEntries = '
const GAMES_FILE = 'src/data/crowdfundingGames.js'
const GAMES_ANCHOR = 'export const crowdfundingGames = '
// seo-config.js keeps its own literal list of game slugs (so the prerender
// script can load it without importing the data). Rewritten alongside the
// games so every game keeps a prerendered OG page.
const SEO_FILE = 'src/data/seo-config.js'
const SEO_SLUGS_ANCHOR = 'const CROWDFUNDING_SLUGS = '
const PAGES_ANCHOR = 'export const pages = '

// Insertion markers in App.jsx. A scaffolded page's `import` is spliced in
// right after the imports marker and its <Route> right after the routes
// marker, so both the normal and bare (preview) renders pick it up.
const IMPORT_MARKER = '// ADMIN:PAGE-IMPORTS'
const ROUTE_MARKER = '{/* ADMIN:PAGE-ROUTES'
// In seo-config.js, the last line of `staticRoutes`. A scaffolded page's
// SEO entry is spliced in right above it so it gets a prerendered OG page.
const SEO_MARKER = '// ADMIN:SEO-ROUTES'

// Home-listing blocks — plain-data arrays edited by anchor.
const LISTING_BLOCKS = {
  sections: { file: HOME_FILE, anchor: 'export const sections = ' },
  pages: { file: HOME_FILE, anchor: PAGES_ANCHOR },
  decks: { file: HOME_FILE, anchor: 'export const decks = ' },
  experiments: { file: HOME_FILE, anchor: 'export const experiments = ' },
}

// Files Push is allowed to commit — everything this panel can write, and
// nothing else. `src/components`, `src/pages`, and `public/assets/sandbox`
// are directories; the rest are single files.
const MANAGED_PATHS = [
  HOME_FILE,
  ENTRIES_FILE,
  REGISTRY_FILE,
  APP_FILE,
  'src/components',
  PAGES_DIR,
  GAMES_FILE,
  SEO_FILE,
  ASSETS_DIR,
]

const COMMIT_MESSAGE = 'Update sandbox content via admin panel'
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// A page source path this panel is allowed to read/write: exactly one
// PascalCase-ish file directly under src/pages/, no traversal.
const PAGE_SOURCE = /^src\/pages\/[A-Za-z0-9_-]+\.jsx$/
// Image types the uploader accepts, mapped to their canonical extension.
const IMAGE_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function readJsonBody(req, maxBytes = 2_000_000) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > maxBytes) reject(new Error('body too large'))
    })
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : null)
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
}

/**
 * Resolve a component `source` (as stored in entries.js) to an absolute
 * path plus whether it's editable here. `src/...` paths are vendored in
 * this repo and editable; anything else resolves through node_modules
 * (the sibling external-site checkout) and is read-only. Returns null for
 * paths that escape their allowed root (traversal guard).
 */
function resolveSource(root, source) {
  if (typeof source !== 'string' || !source) return null
  if (source.startsWith('src/')) {
    const base = path.join(root, 'src')
    const abs = path.resolve(root, source)
    if (abs !== base && !abs.startsWith(base + path.sep)) return null
    return { abs, editable: true }
  }
  const base = path.join(root, 'node_modules')
  const abs = path.resolve(base, source)
  if (!abs.startsWith(base + path.sep)) return null
  return { abs, editable: false }
}

/**
 * Rename one renderer key in registry.jsx (`'from': (…)` → `'to': (…)`),
 * so the preview keeps rendering after a slug change. Throws if `from`
 * isn't present exactly once, or `to` already exists.
 */
function renameRegistryKey(src, from, to) {
  const fromKey = "'" + from + "':"
  const toKey = "'" + to + "':"
  if (src.includes(toKey)) {
    throw new Error(`registry already has a renderer for '${to}'`)
  }
  const parts = src.split(fromKey)
  if (parts.length !== 2) {
    throw new Error(
      `expected exactly one renderer for '${from}' in registry.jsx, found ${parts.length - 1}`
    )
  }
  return parts.join(toKey)
}

/**
 * Resolve a page `source` (as stored in the pages block) to an absolute
 * path, confined to src/pages/*.jsx. Returns null for anything that
 * doesn't match the strict page-source shape (traversal guard).
 */
function resolvePageSource(root, rel) {
  if (typeof rel !== 'string' || !PAGE_SOURCE.test(rel)) return null
  const base = path.join(root, PAGES_DIR)
  const abs = path.resolve(root, rel)
  if (!abs.startsWith(base + path.sep)) return null
  return abs
}

/** '/my-cool-page' → { slug:'my-cool-page', component:'MyCoolPage' }. */
function derivePage(routePath) {
  const slug = String(routePath || '').replace(/^\/+/, '').split('/')[0]
  if (!SLUG.test(slug)) {
    throw new Error(
      `invalid page path: ${JSON.stringify(routePath)} — use a single "/slug" segment (lowercase, digits, hyphens)`
    )
  }
  const pascal = slug
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  const component = pascal.endsWith('Page') ? pascal : pascal + 'Page'
  return { slug, component }
}

/**
 * Splice a `staticRoutes` entry for a scaffolded page into seo-config.js,
 * right above the SEO marker, so the page gets prerendered OG meta like
 * every hand-built page. Throws (before any write) if the marker is missing
 * or the path already has an entry.
 */
function addSeoRoute(seoSrc, { routePath, title, description }, printValue) {
  if (seoSrc.includes(`'${routePath}': {`)) {
    throw new Error(`${SEO_FILE} already has an entry for ${routePath}`)
  }
  const lines = seoSrc.split('\n')
  const i = lines.findIndex((l) => l.includes(SEO_MARKER))
  if (i === -1) throw new Error(`marker not found in ${SEO_FILE}: ${SEO_MARKER}`)
  const name = title || routePath
  const desc = description || `Sandbox preview of ${name}.`
  const entry = {
    title: `${name} | Kato.8 Sandbox`,
    description: desc,
    ogTitle: `${name} — page preview`,
    ogDescription: desc,
  }
  // printValue's KEY_ORDER would put these out of the file's usual
  // title/description/ogTitle/ogDescription order, so print by hand.
  const q = (s) => printValue(s)
  lines.splice(
    i,
    0,
    `  '${routePath}': {`,
    ...Object.entries(entry).map(([k, v]) => `    ${k}: ${q(v)},`),
    '  },'
  )
  return lines.join('\n')
}

/**
 * `{ path: title }` for every key of `staticRoutes` in seo-config.js, read
 * as text (the object holds identifiers like HOME_TITLE, so it can't be
 * evaluated in isolation). `title` is null when it isn't a string literal.
 */
function listSeoRoutes(seoSrc, findBlock) {
  const { start, end } = findBlock(seoSrc, 'export const staticRoutes = ')
  const out = {}
  const re = /^  '([^']+)': \{\s*\n\s*title: (?:'([^']*)')?/gm
  for (const m of seoSrc.slice(start, end).matchAll(re)) out[m[1]] = m[2] || null
  return out
}

/**
 * Every concrete page route in App.jsx (`<Route path="/x" element={<X />}`),
 * with the source file its component is imported from. Skips `/`,
 * parameterized routes (`/:slug`), and `<Navigate>` redirects (old
 * addresses kept alive), none of which are standalone pages.
 */
function listAppRoutes(appSrc) {
  const imports = {}
  for (const m of appSrc.matchAll(/^import\s+(\w+)\s+from\s+'\.\/([^']+)'/gm)) {
    imports[m[1]] = `src/${m[2]}.jsx`
  }
  const routes = []
  for (const m of appSrc.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<(\w+)/g)) {
    const [, routePath, component] = m
    if (routePath === '/' || routePath.includes(':') || component === 'Navigate') continue
    routes.push({ path: routePath, component, source: imports[component] || null })
  }
  return routes
}

/** Insert `line` (re-indented to match the marker) right after the first
 *  line containing `marker`. Throws if the marker isn't present. */
function insertAfterMarker(src, marker, line) {
  const lines = src.split('\n')
  const i = lines.findIndex((l) => l.includes(marker))
  if (i === -1) throw new Error(`marker not found in ${APP_FILE}: ${marker}`)
  const indent = lines[i].match(/^\s*/)[0]
  lines.splice(i + 1, 0, indent + line)
  return lines.join('\n')
}

/**
 * Wire a scaffolded page into App.jsx: an `import` after the imports
 * marker and a `<Route>` after the routes marker. Throws (before any
 * write) if the component is already imported or the route already exists.
 */
function wireAppPage(appSrc, { component, routePath }) {
  if (new RegExp(`\\b${component}\\b`).test(appSrc)) {
    throw new Error(`App.jsx already references ${component}`)
  }
  if (appSrc.includes(`path="${routePath}"`)) {
    throw new Error(`App.jsx already has a route for ${routePath}`)
  }
  let next = insertAfterMarker(
    appSrc,
    IMPORT_MARKER,
    `import ${component} from './pages/${component}'`
  )
  next = insertAfterMarker(
    next,
    ROUTE_MARKER,
    `<Route path="${routePath}" element={<${component} />} />`
  )
  return next
}

/** Starter JSX for a new page. User strings are embedded as JSON-encoded
 *  JSX expressions, so any characters are safe (no injection, no escaping). */
function scaffoldPage({ component, routePath, title, description }) {
  const t = JSON.stringify(title || component)
  const d = JSON.stringify(
    description || 'New page scaffolded from the admin panel — edit me.'
  )
  return `import { asset } from '../utils/asset'

/**
 * ${(title || component).replace(/\*\//g, '* /')} — scaffolded from the dev admin
 * panel (/__admin → Pages). Edit this file's JSX freely: any HTML/JSX works.
 *
 * To drop in an image uploaded from the panel:
 *   <img src={asset('/assets/sandbox/your-image.png')} alt="…" />
 * (\`asset\` is imported above; remove the import if you don't use it.)
 *
 * Title and meta tags come from this route's entry in src/data/seo-config.js
 * (App.jsx renders <Seo> from it), not from this file.
 */
export default function ${component}() {
  return (
    <main className="container" style={{ padding: '48px 0' }}>
      <h1>{${t}}</h1>
      <p>{${d}}</p>
    </main>
  )
}
`
}

/** Strip client-only (`__`-prefixed) keys from a listing array. */
function stripInternal(arr) {
  return (arr || []).map((o) => {
    const c = {}
    for (const k of Object.keys(o)) if (!k.startsWith('__')) c[k] = o[k]
    return c
  })
}

/** Trimmed string, or '' for null/undefined/non-strings. */
function str(v) {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim()
}

/**
 * Normalize one crowdfunding game from the UI into the on-disk shape (see
 * the doc comment in crowdfundingGames.js): required slug (derived from
 * the title if blank), trimmed strings, blank categories/paragraphs
 * dropped, and the optional image fields omitted when empty so the file
 * stays tidy. Throws on an unusable record.
 */
function normalizeGame(g, index) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) {
    throw new Error(`game #${index + 1} is not an object`)
  }
  const title = str(g.title)
  let slug = str(g.slug).toLowerCase()
  if (!slug) {
    slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  }
  if (!SLUG.test(slug)) {
    throw new Error(
      `game #${index + 1}${title ? ` ("${title}")` : ''} needs a valid slug (lowercase, digits, hyphens) — got ${JSON.stringify(slug)}`
    )
  }

  const out = {
    slug,
    title,
    categories: (Array.isArray(g.categories) ? g.categories : []).map(str).filter(Boolean),
    comingSoon: !!g.comingSoon,
  }
  const image = str(g.image)
  if (image) out.image = image
  const cover = g.coverImage && typeof g.coverImage === 'object' ? g.coverImage : null
  const coverSrc = str(cover && cover.src)
  if (coverSrc) out.coverImage = { src: coverSrc, alt: str(cover.alt) || title }
  const itchUrl = str(g.itchUrl)
  if (itchUrl) {
    if (!/^https?:\/\/\S+$/.test(itchUrl)) {
      throw new Error(
        `game #${index + 1}${title ? ` ("${title}")` : ''} has an invalid itch.io URL — must start with http:// or https:// — got ${JSON.stringify(itchUrl)}`
      )
    }
    out.itchUrl = itchUrl
  }
  out.description = str(g.description)
  out.body = (Array.isArray(g.body) ? g.body : []).map(str).filter(Boolean)
  return out
}

/** Filesystem-safe image basename: lowercase, hyphen-separated. */
function safeImageName(name, ext) {
  const stem = String(name || '')
    .replace(/\.[^.]*$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return (stem || 'image') + '.' + ext
}

export function devAdmin() {
  return {
    name: 'kato8-dev-admin',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root
      // serialize.mjs is loaded lazily so a syntax error there surfaces
      // as a request-time 500 rather than crashing the whole dev server.
      const load = () => import('./serialize.mjs')

      const readEntries = async () => {
        const { readBlock } = await load()
        const src = fs.readFileSync(path.join(root, ENTRIES_FILE), 'utf8')
        return readBlock(src, ENTRIES_ANCHOR)
      }

      // Read one home-listing block (e.g. the pages array) from disk.
      const readBlockFile = async (anchor) => {
        const { readBlock } = await load()
        const src = fs.readFileSync(path.join(root, HOME_FILE), 'utf8')
        return readBlock(src, anchor)
      }

      server.middlewares.use('/__admin', async (req, res, next) => {
        const [rawUrl, query = ''] = (req.url || '/').split('?')
        const url = rawUrl

        try {
          // GET /__admin — serve the UI
          if (req.method === 'GET' && (url === '/' || url === '')) {
            res.setHeader('Content-Type', 'text/html')
            res.end(fs.readFileSync(UI_HTML, 'utf8'))
            return
          }

          // GET /__admin/api/info — current git branch (for the UI header)
          if (req.method === 'GET' && url === '/api/info') {
            let branch = null
            try {
              branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
            } catch {
              /* not a git repo — leave null */
            }
            sendJson(res, 200, { branch, isMain: branch === 'main' })
            return
          }

          // GET /__admin/api/data — read all blocks
          if (req.method === 'GET' && url === '/api/data') {
            const { readBlock } = await load()
            const data = {}
            for (const [name, def] of Object.entries(LISTING_BLOCKS)) {
              const src = fs.readFileSync(path.join(root, def.file), 'utf8')
              data[name] = readBlock(src, def.anchor)
            }
            data.components = await readEntries()
            data.crowdfunding = readBlock(
              fs.readFileSync(path.join(root, GAMES_FILE), 'utf8'),
              GAMES_ANCHOR
            )
            sendJson(res, 200, data)
            return
          }

          // PUT /__admin/api/block/<name> — rewrite one home-listing block
          const blockMatch = url.match(/^\/api\/block\/([a-zA-Z]+)$/)
          if (req.method === 'PUT' && blockMatch) {
            const name = blockMatch[1]
            const def = LISTING_BLOCKS[name]
            if (!def) {
              return sendJson(res, 404, {
                error:
                  name === 'components'
                    ? 'use POST /api/components for the component library'
                    : `unknown block: ${name}`,
              })
            }

            const value = await readJsonBody(req)
            if (!Array.isArray(value)) {
              return sendJson(res, 400, { error: 'expected a JSON array' })
            }

            const { writeBlock } = await load()
            const filePath = path.join(root, def.file)
            const src = fs.readFileSync(filePath, 'utf8')
            const nextSrc = writeBlock(src, def.anchor, value)
            fs.writeFileSync(filePath, nextSrc)
            sendJson(res, 200, { ok: true, block: name, count: value.length })
            return
          }

          // POST /__admin/api/components — rewrite previewEntries. Body:
          //   { entries: [...], renames: [{ from, to }] }
          // Renames keep registry.jsx's render keys in sync with slugs.
          if (req.method === 'POST' && url === '/api/components') {
            const body = await readJsonBody(req)
            const entries = body && body.entries
            const renames = (body && body.renames) || []
            if (!Array.isArray(entries)) {
              return sendJson(res, 400, { error: 'expected { entries: [...] }' })
            }

            // Validate slugs (unique, well-formed).
            const seen = new Set()
            for (const e of entries) {
              if (!e || typeof e.name !== 'string' || !SLUG.test(e.name)) {
                return sendJson(res, 400, {
                  error: `invalid slug: ${JSON.stringify(e && e.name)} (use lowercase, digits, hyphens)`,
                })
              }
              if (seen.has(e.name)) {
                return sendJson(res, 400, { error: `duplicate slug: ${e.name}` })
              }
              seen.add(e.name)
            }

            // Apply renames to registry.jsx first; if any fails we abort
            // before touching entries.js so nothing goes half-written.
            const registryPath = path.join(root, REGISTRY_FILE)
            if (renames.length) {
              let registrySrc = fs.readFileSync(registryPath, 'utf8')
              for (const { from, to } of renames) {
                if (!SLUG.test(from) || !SLUG.test(to)) {
                  return sendJson(res, 400, {
                    error: `invalid rename ${from} → ${to}`,
                  })
                }
                registrySrc = renameRegistryKey(registrySrc, from, to)
              }
              fs.writeFileSync(registryPath, registrySrc)
            }

            const { writeBlock } = await load()
            const entriesPath = path.join(root, ENTRIES_FILE)
            const src = fs.readFileSync(entriesPath, 'utf8')
            const nextSrc = writeBlock(src, ENTRIES_ANCHOR, entries)
            fs.writeFileSync(entriesPath, nextSrc)
            sendJson(res, 200, {
              ok: true,
              count: entries.length,
              renamed: renames.length,
            })
            return
          }

          // GET /__admin/api/source?name=<name>&field=<source|styles>
          // Read one of a component's files. `field` defaults to source.
          if (req.method === 'GET' && url === '/api/source') {
            const params = new URLSearchParams(query)
            const name = params.get('name')
            const field = params.get('field') || 'source'
            if (field !== 'source' && field !== 'styles') {
              return sendJson(res, 400, { error: `unknown field: ${field}` })
            }
            const entries = await readEntries()
            const entry = entries.find((e) => e.name === name)
            if (!entry) return sendJson(res, 404, { error: `unknown component: ${name}` })

            const rel = entry[field]
            const resolved = resolveSource(root, rel)
            if (!resolved) {
              return sendJson(res, 200, {
                name,
                field,
                source: rel || '',
                editable: false,
                exists: false,
                content: '',
                note: rel
                  ? 'No resolvable path for this file.'
                  : `This component has no ${field} path set.`,
              })
            }
            const exists = fs.existsSync(resolved.abs)
            sendJson(res, 200, {
              name,
              field,
              source: rel,
              editable: resolved.editable,
              exists,
              content: exists ? fs.readFileSync(resolved.abs, 'utf8') : '',
            })
            return
          }

          // PUT /__admin/api/source — write one of a component's vendored
          // files. Body: { name, content, field? }. field defaults to
          // source. Sibling (read-only) files are 403.
          if (req.method === 'PUT' && url === '/api/source') {
            const body = await readJsonBody(req)
            const name = body && body.name
            const content = body && body.content
            const field = (body && body.field) || 'source'
            if (typeof content !== 'string') {
              return sendJson(res, 400, { error: 'expected { name, content }' })
            }
            if (field !== 'source' && field !== 'styles') {
              return sendJson(res, 400, { error: `unknown field: ${field}` })
            }
            const entries = await readEntries()
            const entry = entries.find((e) => e.name === name)
            if (!entry) return sendJson(res, 404, { error: `unknown component: ${name}` })

            const rel = entry[field]
            const resolved = resolveSource(root, rel)
            if (!resolved) {
              return sendJson(res, 400, { error: `unresolvable ${field}: ${rel}` })
            }
            if (!resolved.editable) {
              return sendJson(res, 403, {
                error: `${rel} lives in external-site and is read-only here.`,
              })
            }
            fs.writeFileSync(resolved.abs, content)
            sendJson(res, 200, { ok: true, name, field, bytes: Buffer.byteLength(content) })
            return
          }

          // GET /__admin/api/file?path=src/pages/<Name>.jsx — read a page's
          // source. Path-gated to src/pages/*.jsx (no entry lookup needed).
          if (req.method === 'GET' && url === '/api/file') {
            const rel = new URLSearchParams(query).get('path')
            const abs = resolvePageSource(root, rel)
            if (!abs) {
              return sendJson(res, 400, {
                error: `not an editable page source: ${JSON.stringify(rel)}`,
              })
            }
            const exists = fs.existsSync(abs)
            sendJson(res, 200, {
              path: rel,
              editable: true,
              exists,
              content: exists ? fs.readFileSync(abs, 'utf8') : '',
            })
            return
          }

          // PUT /__admin/api/file — write a page's source. Body: { path, content }.
          if (req.method === 'PUT' && url === '/api/file') {
            const body = await readJsonBody(req)
            const rel = body && body.path
            const content = body && body.content
            if (typeof content !== 'string') {
              return sendJson(res, 400, { error: 'expected { path, content }' })
            }
            const abs = resolvePageSource(root, rel)
            if (!abs) {
              return sendJson(res, 400, {
                error: `not an editable page source: ${JSON.stringify(rel)}`,
              })
            }
            fs.writeFileSync(abs, content)
            sendJson(res, 200, { ok: true, path: rel, bytes: Buffer.byteLength(content) })
            return
          }

          // POST /__admin/api/pages/create — scaffold a new page file, wire
          // its route into App.jsx, and add/merge its entry in the pages
          // block. Body: { path, title, description, pages? } where `pages`
          // is the current in-memory array (so unsaved edits aren't lost).
          if (req.method === 'POST' && url === '/api/pages/create') {
            const body = await readJsonBody(req)
            const routePath = body && body.path
            const title = (body && body.title) || ''
            const description = (body && body.description) || ''

            // Derive + validate names before touching disk.
            const { slug, component } = derivePage(routePath)
            const normPath = '/' + slug
            const sourceRel = `${PAGES_DIR}/${component}.jsx`
            const abs = resolvePageSource(root, sourceRel)
            if (!abs) {
              return sendJson(res, 400, { error: `could not resolve source for ${component}` })
            }
            if (fs.existsSync(abs)) {
              return sendJson(res, 409, {
                error: `${sourceRel} already exists — pick a different path.`,
              })
            }

            // Which page listing gets the entry: Pages by default, or Pitch
            // Decks when created from that tab. `pages` in the body and the
            // reply is that block's array either way.
            const anchor = body && body.block === 'decks' ? LISTING_BLOCKS.decks.anchor : PAGES_ANCHOR
            // Merge the entry into the provided (or on-disk) array.
            let pages = Array.isArray(body && body.pages)
              ? stripInternal(body.pages)
              : await readBlockFile(anchor)
            const existing = pages.find((p) => p && p.path === normPath)
            if (existing) {
              existing.title = title || existing.title
              existing.description = description || existing.description
              existing.source = sourceRel
            } else {
              pages = [...pages, { path: normPath, title, source: sourceRel, description }]
            }

            // Wire App.jsx + seo-config.js (each validates no collision first).
            const { writeBlock, printValue } = await load()
            const appPath = path.join(root, APP_FILE)
            const appSrc = fs.readFileSync(appPath, 'utf8')
            const nextApp = wireAppPage(appSrc, { component, routePath: normPath })
            const seoPath = path.join(root, SEO_FILE)
            const nextSeo = addSeoRoute(
              fs.readFileSync(seoPath, 'utf8'),
              { routePath: normPath, title, description },
              printValue
            )

            // All validated — write pages block, source file, App.jsx, SEO.
            const homePath = path.join(root, HOME_FILE)
            const homeSrc = fs.readFileSync(homePath, 'utf8')
            fs.writeFileSync(homePath, writeBlock(homeSrc, anchor, pages))
            fs.writeFileSync(abs, scaffoldPage({ component, routePath: normPath, title, description }))
            fs.writeFileSync(appPath, nextApp)
            fs.writeFileSync(seoPath, nextSeo)

            sendJson(res, 200, {
              ok: true,
              pages,
              created: { path: normPath, title, source: sourceRel, description },
              component,
            })
            return
          }

          // GET /__admin/api/routes — route discovery. Every page route in
          // App.jsx, which home listing(s) it appears in, and whether it has
          // a staticRoutes SEO entry, so the panel can flag pages that were
          // added in code but never listed (or never given OG meta).
          if (req.method === 'GET' && url === '/api/routes') {
            const { readBlock, findBlock } = await load()
            const homeSrc = fs.readFileSync(path.join(root, HOME_FILE), 'utf8')
            const listed = {}
            for (const name of Object.keys(LISTING_BLOCKS)) {
              for (const e of readBlock(homeSrc, LISTING_BLOCKS[name].anchor)) {
                ;(listed[e.path] ||= []).push(name)
              }
            }
            // Retired pages are listed on /archive (src/data/archive.js),
            // not on the home page; count that as listed.
            const archiveSrc = fs.readFileSync(path.join(root, 'src/data/archive.js'), 'utf8')
            for (const m of archiveSrc.matchAll(/^\s*path: '([^']+)'/gm)) {
              ;(listed[m[1]] ||= []).push('archive')
            }
            // Read from disk (not ssrLoadModule, whose cache lags a write
            // made a moment earlier, e.g. right after "Create file & route").
            const seo = listSeoRoutes(fs.readFileSync(path.join(root, SEO_FILE), 'utf8'), findBlock)
            const routes = listAppRoutes(
              fs.readFileSync(path.join(root, APP_FILE), 'utf8')
            ).map((r) => ({
              ...r,
              listedIn: listed[r.path] || [],
              hasSeo: r.path in seo,
              seoTitle: seo[r.path] || null,
            }))
            sendJson(res, 200, { routes })
            return
          }

          // PUT /__admin/api/crowdfunding — rewrite the crowdfundingGames
          // array (add / edit / delete / reorder) and the matching SEO slug
          // list. Body: the full games array. Responds with the normalized
          // games so the UI can adopt exactly what landed on disk.
          if (req.method === 'PUT' && url === '/api/crowdfunding') {
            const value = await readJsonBody(req)
            if (!Array.isArray(value)) {
              return sendJson(res, 400, { error: 'expected a JSON array of games' })
            }
            let games
            try {
              games = value.map((g, i) => normalizeGame(g, i))
            } catch (err) {
              return sendJson(res, 400, { error: err.message })
            }
            const seen = new Set()
            for (const g of games) {
              if (seen.has(g.slug)) {
                return sendJson(res, 400, { error: `duplicate slug: ${g.slug}` })
              }
              seen.add(g.slug)
            }

            // Build both new sources before writing either, so a failed
            // round-trip leaves both files untouched.
            const { writeBlock } = await load()
            const gamesPath = path.join(root, GAMES_FILE)
            const seoPath = path.join(root, SEO_FILE)
            const nextGames = writeBlock(fs.readFileSync(gamesPath, 'utf8'), GAMES_ANCHOR, games)
            const nextSeo = writeBlock(
              fs.readFileSync(seoPath, 'utf8'),
              SEO_SLUGS_ANCHOR,
              games.map((g) => g.slug)
            )
            fs.writeFileSync(gamesPath, nextGames)
            fs.writeFileSync(seoPath, nextSeo)
            sendJson(res, 200, { ok: true, count: games.length, games })
            return
          }

          // POST /__admin/api/upload — save an uploaded image under
          // public/assets/sandbox. Body: { filename, dataUrl }.
          if (req.method === 'POST' && url === '/api/upload') {
            const body = await readJsonBody(req, 12_000_000)
            const dataUrl = body && body.dataUrl
            const m = typeof dataUrl === 'string'
              ? dataUrl.match(/^data:([^;]+);base64,(.*)$/)
              : null
            if (!m) {
              return sendJson(res, 400, { error: 'expected { filename, dataUrl } (base64 data URL)' })
            }
            const ext = IMAGE_EXT[m[1]]
            if (!ext) {
              return sendJson(res, 400, {
                error: `unsupported image type: ${m[1]} (png, jpg, gif, svg, webp)`,
              })
            }
            const buf = Buffer.from(m[2], 'base64')
            if (buf.length > 8_000_000) {
              return sendJson(res, 413, { error: 'image too large (8 MB max)' })
            }

            const dir = path.join(root, ASSETS_DIR)
            fs.mkdirSync(dir, { recursive: true })
            let file = safeImageName(body.filename, ext)
            // Avoid clobbering an existing file: suffix -1, -2, …
            if (fs.existsSync(path.join(dir, file))) {
              const stem = file.replace(/\.[^.]*$/, '')
              let n = 1
              while (fs.existsSync(path.join(dir, `${stem}-${n}.${ext}`))) n++
              file = `${stem}-${n}.${ext}`
            }
            fs.writeFileSync(path.join(dir, file), buf)
            const publicPath = `/assets/sandbox/${file}`
            sendJson(res, 200, {
              ok: true,
              file,
              path: publicPath,
              snippet: `asset('${publicPath}')`,
              bytes: buf.length,
            })
            return
          }

          // POST /__admin/api/publish — commit + push the managed files
          if (req.method === 'POST' && url === '/api/publish') {
            let branch
            try {
              branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
            } catch {
              return sendJson(res, 500, { error: 'not a git repository' })
            }

            git(root, ['add', '--', ...MANAGED_PATHS])
            const staged = git(root, [
              'diff', '--cached', '--name-only', '--', ...MANAGED_PATHS,
            ])
            if (!staged) {
              return sendJson(res, 200, {
                published: false,
                reason: 'No changes to push — save an edit first.',
                branch,
              })
            }

            git(root, ['commit', '-m', COMMIT_MESSAGE, '--', ...MANAGED_PATHS])
            const sha = git(root, ['rev-parse', '--short', 'HEAD'])

            try {
              git(root, ['push', 'origin', 'HEAD'])
            } catch (err) {
              return sendJson(res, 500, {
                error: 'commit succeeded but push failed: ' + (err.stderr || err.message),
                branch,
                sha,
              })
            }

            const isMain = branch === 'main'
            sendJson(res, 200, {
              published: true,
              branch,
              sha,
              isMain,
              deploy: isMain,
              files: staged.split('\n').filter(Boolean),
              message: isMain
                ? `Pushed ${sha} to main — the Pages deploy is starting.`
                : `Pushed ${sha} to ${branch}. Merge it to main to deploy.`,
            })
            return
          }

          next()
        } catch (err) {
          sendJson(res, 500, { error: String(err && err.message ? err.message : err) })
        }
      })
    },
  }
}
