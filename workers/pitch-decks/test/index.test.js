import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker, { renderViewer } from '../src/index.js'
import { contentType, deckSummary, fileKey, imageKey, isSitePath, manifestKey, slugify } from '../src/deck.js'

const CODE = 'q3Zk8V1nT0bXyR5mW2pLcA'
const DECK = { id: 'last-light', title: 'Last Light', pages: 3, width: 1920, height: 1080, version: 'v1' }
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).buffer

/** Fake KV namespaces. `links` → DECKS, `slides` → SLIDES. Records lookups. */
function env({ links = { [CODE]: { deck: DECK.id } }, decks = [DECK], images = true, files = {} } = {}) {
  const lookups = []
  const slides = new Map()
  for (const d of decks) {
    slides.set(manifestKey(d.id), d)
    if (images) for (let n = 1; n <= d.pages; n++) slides.set(imageKey(d.id, d.version, n), JPEG)
  }
  for (const [key, value] of Object.entries(files)) slides.set(key, value)
  const ns = (map) => ({
    async get(key, type) {
      lookups.push(key)
      const v = map instanceof Map ? map.get(key) : map[key]
      if (v == null) return null
      if (type === 'json') return v
      if (type === 'arrayBuffer') return v
      throw new Error(`unexpected type ${type}`)
    },
  })
  return { lookups, DECKS: ns(links), SLIDES: ns(slides) }
}

const get = (path, e, method = 'GET') => worker.fetch(new Request(`https://decks.test${path}`, { method }), e)

test('a live link shows the slide viewer for its deck', async () => {
  const res = await get(`/d/${CODE}`, env())
  assert.equal(res.status, 200)
  const body = await res.text()
  assert.ok(body.includes('<h1>Last Light</h1>'))
  assert.ok(body.includes(`data-base="/d/${CODE}/"`))
  assert.ok(body.includes('data-pages="3"'))
  assert.ok(body.includes(`src="/d/${CODE}/1.jpg?v=v1"`))
  assert.ok(body.includes('<script src="/viewer.js" defer></script>'))
  assert.ok(body.includes('--ratio: 1920 / 1080'))
})

test('a trailing slash still shows the viewer', async () => {
  assert.equal((await get(`/d/${CODE}/`, env())).status, 200)
})

test('slides are served as JPEGs while the link is on', async () => {
  const res = await get(`/d/${CODE}/2.jpg`, env())
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Content-Type'), 'image/jpeg')
  assert.match(res.headers.get('Cache-Control'), /private/)
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), new Uint8Array(JPEG))
})

test('slides outside the deck, or missing from storage, 404', async () => {
  for (const n of [0, 4, 999]) assert.equal((await get(`/d/${CODE}/${n}.jpg`, env())).status, 404, n)
  assert.equal((await get(`/d/${CODE}/1.jpg`, env({ images: false }))).status, 404)
})

test('a switched-off link serves neither the viewer nor its slides', async () => {
  const e = env({ links: { [CODE]: { deck: DECK.id, disabled: true } } })
  assert.equal((await get(`/d/${CODE}`, e)).status, 404)
  assert.equal((await get(`/d/${CODE}/1.jpg`, e)).status, 404)
})

test('a link whose deck was deleted 404s', async () => {
  assert.equal((await get(`/d/${CODE}`, env({ decks: [] }))).status, 404)
})

test('unknown, switched-off and orphaned links are indistinguishable 404s', async () => {
  const secret = { ...DECK, title: 'Secret title' }
  const bodies = []
  for (const e of [
    env({ links: {}, decks: [secret] }),
    env({ links: { [CODE]: { deck: DECK.id, disabled: true } }, decks: [secret] }),
    env({ decks: [] }),
  ]) {
    const res = await get(`/d/${CODE}`, e)
    assert.equal(res.status, 404)
    bodies.push(await res.text())
  }
  assert.equal(new Set(bodies).size, 1)
  assert.ok(!bodies[0].includes('Secret title'))
})

test('every response is noindex; pages are uncached with a strict CSP', async () => {
  for (const path of [`/d/${CODE}`, `/d/${CODE}/1.jpg`, '/d/unknown-code-123456']) {
    const res = await get(path, env())
    assert.match(res.headers.get('X-Robots-Tag'), /noindex/, path)
    assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer', path)
  }
  for (const path of [`/d/${CODE}`, '/d/unknown-code-123456']) {
    const res = await get(path, env())
    assert.match(res.headers.get('Cache-Control'), /no-store/)
    const csp = res.headers.get('Content-Security-Policy')
    assert.match(csp, /script-src 'self'/)
    assert.match(csp, /img-src 'self'/)
    assert.doesNotMatch(csp, /unsafe-eval|frame-src/)
  }
})

test('malformed codes and other paths 404 without a KV lookup', async () => {
  for (const path of ['/', '/d/', '/d/short', `/x/${CODE}`, '/d/../../etc', `/d/${CODE}//1.jpg`, `/d/${CODE}/1.jpg/`]) {
    const e = env()
    const res = await get(path, e)
    assert.equal(res.status, 404, path)
    assert.deepEqual(e.lookups, [], path)
  }
})

test('a slides deck 404s for any path that isn\'t a slide', async () => {
  // These could be website-deck files, so they're looked up, but a slides
  // deck has nothing at them.
  for (const path of [`/d/${CODE}/extra`, `/d/${CODE}/1.png`, `/d/${CODE}/1234.jpg`, `/d/${CODE}/index.html`]) {
    assert.equal((await get(path, env())).status, 404, path)
  }
})

test('non-GET methods 404', async () => {
  const e = env()
  assert.equal((await get(`/d/${CODE}`, e, 'POST')).status, 404)
  assert.deepEqual(e.lookups, [])
})

test('the deck title is escaped', () => {
  const body = renderViewer(CODE, { ...DECK, title: '<img src=x onerror=alert(1)>' })
  assert.ok(!body.includes('<img src=x'))
  assert.ok(body.includes('&lt;img src=x onerror=alert(1)&gt;'))
})

test('slugify makes deck ids from titles', () => {
  assert.equal(slugify('Big Boss Cleanup'), 'big-boss-cleanup')
  assert.equal(slugify('  Kato.8 Studios!! '), 'kato-8-studios')
  assert.equal(slugify('Café Noir'), 'cafe-noir')
  assert.equal(slugify('***'), 'deck')
})

test('the phone scroll view lists every slide, lazy-loading all but the first two', () => {
  const body = renderViewer(CODE, { ...DECK, pages: 4 })
  for (let n = 1; n <= 4; n++) assert.ok(body.includes(`<figure id="s${n}" data-n="${n}"><img src="/d/${CODE}/${n}.jpg?v=v1"`), n)
  assert.equal((body.match(/loading="eager"/g) || []).length, 2)
  assert.equal((body.match(/loading="lazy"/g) || []).length, 2)
  assert.ok(!body.includes('id="s5"'))
})

// ── Website decks ────────────────────────────────────────────────────────

const SITE_CODE = 'Zx9Yw8Vu7Ts6Rq5Po4Nm3L'
const SITE = {
  id: 'agent-site',
  title: 'Agent site',
  kind: 'site',
  entry: 'index.html',
  fileCount: 4,
  files: ['assets/img.png', 'index.html', 'script.js', 'style.css'],
  version: 's1',
}
const bytes = (s) => new TextEncoder().encode(s).buffer
const SITE_FILES = {
  [fileKey(SITE.id, SITE.version, 'index.html')]: bytes('<!doctype html><title>Site</title><link rel="stylesheet" href="style.css">'),
  [fileKey(SITE.id, SITE.version, 'style.css')]: bytes('body { color: red }'),
  [fileKey(SITE.id, SITE.version, 'script.js')]: bytes('console.log(1)'),
  [fileKey(SITE.id, SITE.version, 'assets/img.png')]: new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer,
  // In storage but not in the manifest: must never be served.
  [fileKey(SITE.id, SITE.version, 'secret.txt')]: bytes('nope'),
}

/** Both kinds side by side: CODE → slides deck, SITE_CODE → website deck. */
const siteEnv = (over = {}) =>
  env({
    links: { [CODE]: { deck: DECK.id }, [SITE_CODE]: { deck: SITE.id, note: 'Jane' } },
    decks: [DECK, SITE],
    files: SITE_FILES,
    ...over,
  })

test('a website link without the trailing slash redirects to it', async () => {
  const res = await get(`/d/${SITE_CODE}`, siteEnv())
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('Location'), `/d/${SITE_CODE}/`)
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
})

test('a website link serves its index.html with the site CSP, uncached', async () => {
  const res = await get(`/d/${SITE_CODE}/`, siteEnv())
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Content-Type'), 'text/html; charset=utf-8')
  assert.equal(res.headers.get('Cache-Control'), 'private, no-store')
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
  assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer')
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff')
  const csp = res.headers.get('Content-Security-Policy')
  assert.match(csp, /default-src 'self'/)
  assert.match(csp, /script-src 'self'(;|$)/)
  assert.match(csp, /frame-ancestors 'none'/)
  assert.match(csp, /font-src 'self' https:\/\/fonts\.gstatic\.com/)
  assert.doesNotMatch(csp, /unsafe-eval|script-src[^;]*unsafe-inline/)
  assert.match(await res.text(), /<title>Site<\/title>/)
  // /index.html directly is the same page.
  assert.equal((await get(`/d/${SITE_CODE}/index.html`, siteEnv())).status, 200)
})

test('listed website files are served with their content type', async () => {
  for (const [path, type] of [
    ['style.css', 'text/css; charset=utf-8'],
    ['script.js', 'text/javascript; charset=utf-8'],
    ['assets/img.png', 'image/png'],
  ]) {
    const res = await get(`/d/${SITE_CODE}/${path}`, siteEnv())
    assert.equal(res.status, 200, path)
    assert.equal(res.headers.get('Content-Type'), type, path)
    assert.equal(res.headers.get('Cache-Control'), 'private, max-age=300', path)
    assert.match(res.headers.get('X-Robots-Tag'), /noindex/, path)
  }
  const png = await get(`/d/${SITE_CODE}/assets/img.png`, siteEnv())
  assert.deepEqual(new Uint8Array(await png.arrayBuffer()), new Uint8Array([0x89, 0x50, 0x4e, 0x47]))
})

test('website files not in the manifest 404, even if they are in storage', async () => {
  for (const path of ['secret.txt', 'missing.css', 'assets/', 'assets', 'Style.css', '1.jpg']) {
    const e = siteEnv()
    const res = await get(`/d/${SITE_CODE}/${path}`, e)
    assert.equal(res.status, 404, path)
    assert.ok(!e.lookups.some((k) => k.startsWith('file:') && k.endsWith(path)), path)
  }
  // Listed but missing from storage.
  const e = siteEnv({ files: {} })
  assert.equal((await get(`/d/${SITE_CODE}/style.css`, e)).status, 404)
})

test('traversal and odd website paths 404 without a KV lookup', async () => {
  const long = 'a'.repeat(201)
  for (const path of [
    `/d/${SITE_CODE}/%2e%2e/%2e%2e/etc/passwd`,
    `/d/${SITE_CODE}/assets/..%2fsecret.txt`,
    `/d/${SITE_CODE}/assets%2f..%2fsecret.txt`,
    `/d/${SITE_CODE}/assets%5cimg.png`,
    `/d/${SITE_CODE}//index.html`,
    `/d/${SITE_CODE}/my%20file.css`,
    `/d/${SITE_CODE}/caf%C3%A9.css`,
    `/d/${SITE_CODE}/${long}`,
  ]) {
    const e = siteEnv()
    const res = await get(path, e)
    assert.equal(res.status, 404, path)
    // The URL parser resolves %2e%2e segments first, here to a path outside
    // /d/<code>/ altogether; either way nothing is read. (It also turns a
    // literal backslash into "/" and drops "./" segments, as browsers do, so
    // those reach the Worker as ordinary paths.)
    assert.deepEqual(e.lookups, [], path)
  }
})

test('a switched-off website link 404s for the redirect, the page and every file', async () => {
  const e = siteEnv({ links: { [SITE_CODE]: { deck: SITE.id, disabled: true } } })
  for (const path of ['', '/', '/index.html', '/style.css', '/assets/img.png']) {
    const res = await get(`/d/${SITE_CODE}${path}`, e)
    assert.equal(res.status, 404, path)
    assert.ok(!e.lookups.some((k) => k.startsWith('file:')), path)
  }
})

test('a website deck whose manifest lacks its entry file 404s', async () => {
  const broken = { ...SITE, files: ['style.css'] }
  assert.equal((await get(`/d/${SITE_CODE}/`, siteEnv({ decks: [DECK, broken] }))).status, 404)
  assert.equal((await get(`/d/${SITE_CODE}/style.css`, siteEnv({ decks: [DECK, broken] }))).status, 404)
})

test('only the website entry page is logged as a view', async () => {
  const logged = []
  const orig = console.log
  console.log = (line) => logged.push(line)
  try {
    await get(`/d/${SITE_CODE}`, siteEnv())
    await get(`/d/${SITE_CODE}/`, siteEnv())
    await get(`/d/${SITE_CODE}/style.css`, siteEnv())
    await get(`/d/${SITE_CODE}/assets/img.png`, siteEnv())
  } finally {
    console.log = orig
  }
  assert.equal(logged.length, 1)
  assert.deepEqual(JSON.parse(logged[0]), { event: 'view', code: SITE_CODE.slice(0, 6), deck: SITE.id, note: 'Jane' })
})

test('slides decks behave the same alongside website decks', async () => {
  const e = siteEnv()
  const viewer = await get(`/d/${CODE}`, e)
  assert.equal(viewer.status, 200)
  assert.match(viewer.headers.get('Content-Security-Policy'), /default-src 'none'/)
  assert.ok((await viewer.text()).includes('<h1>Last Light</h1>'))
  assert.equal((await get(`/d/${CODE}/`, e)).status, 200)
  assert.equal((await get(`/d/${CODE}/2.jpg`, e)).headers.get('Content-Type'), 'image/jpeg')
  assert.equal((await get(`/d/${CODE}/style.css`, e)).status, 404)
  // An explicit kind: 'slides' is the same as none.
  const e2 = siteEnv({ decks: [{ ...DECK, kind: 'slides' }, SITE] })
  assert.equal((await get(`/d/${CODE}`, e2)).status, 200)
})

test('website paths: the shared rule', () => {
  for (const p of ['index.html', 'assets/img.png', 'fonts/Reem-Kufi_600.woff2', 'a/b/c/d.js', '.well-known/x']) assert.ok(isSitePath(p), p)
  for (const p of ['', '/index.html', '../x', 'a/../b', './a', 'a//b', 'a/', 'a\\b', 'my file.css', 'café.css', 'a%2fb', 'x'.repeat(201)]) {
    assert.ok(!isSitePath(p), p)
  }
})

test('content types by extension', () => {
  assert.equal(contentType('index.html'), 'text/html; charset=utf-8')
  assert.equal(contentType('a/b.MJS'), 'text/javascript; charset=utf-8')
  assert.equal(contentType('f.woff2'), 'font/woff2')
  assert.equal(contentType('v.webm'), 'video/webm')
  assert.equal(contentType('x.jpeg'), 'image/jpeg')
  assert.equal(contentType('README'), 'application/octet-stream')
  assert.equal(contentType('dir.v2/file'), 'application/octet-stream')
})

test('deck summaries fit KV metadata and drop the file list', () => {
  const files = Array.from({ length: 2000 }, (_, i) => `assets/some/long/folder/name/image-${i}.webp`)
  const s = deckSummary({ ...SITE, title: 'T'.repeat(200), source: 'S'.repeat(120), files, fileCount: files.length, updated: new Date().toISOString() })
  assert.equal(s.kind, 'site')
  assert.equal(s.fileCount, 2000)
  assert.ok(!('files' in s))
  assert.ok(Buffer.byteLength(JSON.stringify(s)) < 1000)
  assert.deepEqual(deckSummary(DECK), { ...DECK, kind: 'slides', updated: undefined, source: undefined })
})
