import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker, { renderViewer } from '../src/index.js'
import {
  MAX_CODE_LENGTH,
  NEW_CODE_RE,
  contentType,
  deckSummary,
  fileKey,
  imageKey,
  isSitePath,
  manifestKey,
  slugify,
} from '../src/deck.js'

// A link's code is a readable name, usually the deck's own id.
const CODE = 'last-light'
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
  const tooLong = 'a'.repeat(65)
  for (const path of ['/', '/d/', '/d/ab', `/d/${tooLong}`, '/d/Last Light', `/x/${CODE}`, '/d/../../etc', `/d/${CODE}//1.jpg`, `/d/${CODE}/1.jpg/`]) {
    const e = env()
    const res = await get(path, e)
    assert.equal(res.status, 404, path)
    assert.deepEqual(e.lookups, [], path)
  }
})

test('a short readable code is a valid address', async () => {
  const e = env({ links: { ll: { deck: DECK.id } } })
  const res = await get('/d/ll', e)
  assert.equal(res.status, 404, 'two characters is below the minimum')
  assert.deepEqual(e.lookups, [])
  const ok = env({ links: { 'l-l': { deck: DECK.id } } })
  assert.equal((await get('/d/l-l', ok)).status, 200)
})

test('a code chosen now has to read as a plain name', () => {
  for (const code of ['last-light', 'demo', 'game-preview-2', 'a1']) {
    assert.ok(NEW_CODE_RE.test(code), code)
  }
  // Shapes that would make an address people can't read out or retype.
  for (const code of ['Last-Light', 'last_light', 'last--light', '-last', 'last-', 'last light', '']) {
    assert.ok(!NEW_CODE_RE.test(code), code)
  }
  // Long enough for a real name, short enough to say.
  assert.ok(MAX_CODE_LENGTH >= 20 && MAX_CODE_LENGTH <= 64)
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

const SITE_CODE = 'agent-site'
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
  assert.deepEqual(JSON.parse(logged[0]), { event: 'view', code: SITE_CODE, deck: SITE.id, note: 'Jane' })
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

// ── Passphrases (src/gate.js wired into the Worker) ──────────────────────

const PASS = 'KTBWNRSD'

/** A request with a Cookie header, and optionally a form body. */
const fetchWith = (path, e, { cookie, form, method = 'GET', origin, site } = {}) => {
  const headers = {}
  if (cookie) headers.Cookie = cookie
  if (origin) headers.Origin = origin
  if (site) headers['Sec-Fetch-Site'] = site
  const body = form === undefined ? undefined : new URLSearchParams(form)
  return worker.fetch(new Request(`https://decks.test${path}`, { method, headers, body }), e)
}

/** The `k8d=…` pair out of a Set-Cookie header, ready to send back. */
const cookieFrom = (res) => res.headers.get('Set-Cookie').split(';')[0]

const lockedEnv = (over = {}) => env({ links: { [CODE]: { deck: DECK.id, pass: PASS, note: 'Jane' } }, ...over })

/**
 * What a real browser sends when the form is submitted: `Origin: null`,
 * because every page here carries `Referrer-Policy: no-referrer`, plus
 * `Sec-Fetch-Site: same-origin`. Every test below goes through this, so a
 * check that refuses the browser's own shape fails the whole block.
 */
const unlock = async (code, e, pass = PASS) =>
  fetchWith(`/d/${code}/__unlock`, e, {
    method: 'POST', form: { pass }, origin: 'null', site: 'same-origin',
  })

test('a link with a passphrase asks for it instead of showing the deck', async () => {
  const res = await get(`/d/${CODE}`, lockedEnv())
  assert.equal(res.status, 200)
  const body = await res.text()
  assert.ok(body.includes(`action="/d/${CODE}/__unlock"`))
  assert.ok(body.includes('name="pass"'))
  assert.ok(!body.includes('id="viewer"'))
  // The form may post back; nothing else on the Worker may.
  assert.match(res.headers.get('Content-Security-Policy'), /form-action 'self'/)
  assert.equal(res.headers.get('Cache-Control'), 'private, no-store')
})

test('the passphrase form gives away nothing about the deck', async () => {
  const body = await (await get(`/d/${CODE}`, lockedEnv())).text()
  // Not the deck's title, not the note, not the slide count. The code itself
  // is in the form's action, but that's the address the visitor already has.
  assert.ok(!body.includes('Last Light'))
  assert.ok(!body.includes('Jane'))
  assert.ok(!body.includes('data-pages'))
})

test("a locked link's slides 404 until the passphrase is entered", async () => {
  for (const path of ['1.jpg', '2.jpg', '3.jpg']) {
    assert.equal((await get(`/d/${CODE}/${path}`, lockedEnv())).status, 404, path)
  }
})

test('the right passphrase sets a cookie and redirects to the deck', async () => {
  const res = await unlock(CODE, lockedEnv())
  assert.equal(res.status, 303)
  assert.equal(res.headers.get('Location'), `/d/${CODE}`)
  assert.match(res.headers.get('Set-Cookie'), new RegExp(`^k8d=[^;]+; Path=/d/${CODE};`))
  assert.match(res.headers.get('Set-Cookie'), /HttpOnly/)
})

test('the cookie then opens the viewer and its slides', async () => {
  const e = lockedEnv()
  const cookie = cookieFrom(await unlock(CODE, e))

  const viewer = await fetchWith(`/d/${CODE}`, e, { cookie })
  assert.equal(viewer.status, 200)
  assert.ok((await viewer.text()).includes('<h1>Last Light</h1>'))

  const slide = await fetchWith(`/d/${CODE}/1.jpg`, e, { cookie })
  assert.equal(slide.status, 200)
  assert.equal(slide.headers.get('Content-Type'), 'image/jpeg')
})

test('a cookie for one link does not open another', async () => {
  const other = 'phantom-rift'
  const e = env({ links: { [CODE]: { deck: DECK.id, pass: PASS }, [other]: { deck: DECK.id, pass: 'ABCD-EFGH-JKMN' } } })
  const cookie = cookieFrom(await unlock(CODE, e))
  const res = await fetchWith(`/d/${other}`, e, { cookie })
  assert.equal(res.status, 200)
  assert.ok((await res.text()).includes('name="pass"'))
})

test('a wrong passphrase shows the form again, and opens nothing', async () => {
  const e = lockedEnv()
  const res = await unlock(CODE, e, 'wrong')
  assert.equal(res.status, 401)
  const body = await res.text()
  // escapeHtml() turns the apostrophe into an entity on the way out.
  assert.ok(body.includes('match'))
  assert.ok(body.includes('Check it and try again'))
  assert.ok(!body.includes('id="viewer"'))
  // Any cookie it was sent with is cleared rather than left to be retried.
  assert.match(res.headers.get('Set-Cookie'), /Max-Age=0/)
})

test('an empty or missing passphrase is refused', async () => {
  const e = lockedEnv()
  assert.equal((await unlock(CODE, e, '')).status, 401)
  const bare = await fetchWith(`/d/${CODE}/__unlock`, e, { method: 'POST', origin: 'https://decks.test' })
  assert.equal(bare.status, 401)
})

test('a passphrase typed loosely still opens the deck', async () => {
  const e = lockedEnv()
  assert.equal((await unlock(CODE, e, ' ktbw nrsd ')).status, 303)
  // A link still holding one of the dashed codes works the same way.
  const old = env({ links: { [CODE]: { deck: DECK.id, pass: 'K7F2-9QXM-3BVT' } } })
  assert.equal((await unlock(CODE, old, ' k7f2 9qxm 3bvt ')).status, 303)
})

test('a passphrase chosen as words is accepted as typed', async () => {
  const chosen = 'Big Boss, seed round'
  const e = env({ links: { [CODE]: { deck: DECK.id, pass: chosen } } })
  assert.equal((await unlock(CODE, e, chosen)).status, 303)
  assert.equal((await unlock(CODE, e, `  ${chosen}  `)).status, 303)
  // Exact, because the case and punctuation are the point.
  assert.equal((await unlock(CODE, e, 'big boss, seed round')).status, 401)
})

test('unlocking is refused from another site, and for a link that does not exist', async () => {
  const e = lockedEnv()
  const post = (over) => fetchWith(`/d/${CODE}/__unlock`, e, { method: 'POST', form: { pass: PASS }, ...over })
  // Sec-Fetch-Site settles it where the browser sends it...
  assert.equal((await post({ origin: 'null', site: 'cross-site' })).status, 404)
  assert.equal((await post({ origin: 'https://decks.test', site: 'cross-site' })).status, 404)
  // ...and the Origin where it doesn't.
  assert.equal((await post({ origin: 'https://evil.test' })).status, 404)
  assert.equal((await unlock('nosuchlinkcodeatall00', e)).status, 404)
  assert.equal((await unlock(CODE, env({ links: {} }))).status, 404)
})

test('the form\'s own post is accepted, opaque Origin and all', async () => {
  // The regression that shipped: `Referrer-Policy: no-referrer` makes Chrome
  // send `Origin: null` on a form navigation, which an Origin comparison
  // reads as another site. curl sends no Origin at all and never saw it.
  const e = lockedEnv()
  const post = (over) => fetchWith(`/d/${CODE}/__unlock`, e, { method: 'POST', form: { pass: PASS }, ...over })
  for (const over of [
    { origin: 'null', site: 'same-origin' },  // Chrome submitting the form
    { origin: 'https://decks.test', site: 'same-origin' },
    { origin: 'null' },                       // no Sec-Fetch-Site to go on
    {},                                       // curl, and anything older
  ]) {
    assert.equal((await post(over)).status, 303, JSON.stringify(over))
  }
})

test('a switched-off link stays off even with the right passphrase', async () => {
  const e = env({ links: { [CODE]: { deck: DECK.id, pass: PASS, disabled: true } } })
  assert.equal((await unlock(CODE, e)).status, 404)
  assert.equal((await get(`/d/${CODE}`, e)).status, 404)
})

test('the unlock path is a POST only, and is not read as a deck file', async () => {
  const e = lockedEnv()
  const res = await get(`/d/${CODE}/__unlock`, e)
  assert.equal(res.status, 404)
  assert.ok(!(await res.text()).includes('name="pass"'))
})

test('a link with no passphrase still opens straight away', async () => {
  // Links made before passphrases existed, and ones made without.
  for (const link of [{ deck: DECK.id }, { deck: DECK.id, pass: '' }]) {
    const e = env({ links: { [CODE]: link } })
    assert.equal((await get(`/d/${CODE}`, e)).status, 200)
    assert.equal((await get(`/d/${CODE}/1.jpg`, e)).status, 200)
    // Posting to unlock just sends them to the deck.
    const res = await unlock(CODE, e)
    assert.equal(res.status, 303)
    assert.equal(res.headers.get('Set-Cookie'), null)
  }
})

test('a locked website deck asks on its pages and 404s its files', async () => {
  const e = siteEnv({ links: { [SITE_CODE]: { deck: SITE.id, pass: PASS } } })
  for (const path of ['', '/', '/index.html']) {
    const res = await fetchWith(`/d/${SITE_CODE}${path}`, e)
    assert.equal(res.status, 200, path)
    assert.ok((await res.text()).includes('name="pass"'), path)
  }
  for (const path of ['style.css', 'script.js', 'assets/img.png']) {
    assert.equal((await get(`/d/${SITE_CODE}/${path}`, e)).status, 404, path)
  }
})

test('a locked website deck opens fully once unlocked', async () => {
  const e = siteEnv({ links: { [SITE_CODE]: { deck: SITE.id, pass: PASS } } })
  const res = await unlock(SITE_CODE, e)
  assert.equal(res.status, 303)
  // A website needs the trailing slash for its relative URLs.
  assert.equal(res.headers.get('Location'), `/d/${SITE_CODE}/`)
  const cookie = cookieFrom(res)

  const page = await fetchWith(`/d/${SITE_CODE}/`, e, { cookie })
  assert.equal(page.status, 200)
  assert.ok((await page.text()).includes('<title>Site</title>'))
  assert.equal((await fetchWith(`/d/${SITE_CODE}/style.css`, e, { cookie })).status, 200)
})

test('analytics events only reach GA once the link is unlocked', async () => {
  const e = { ...lockedEnv(), GA_MEASUREMENT_ID: 'G-TEST123', GA_API_SECRET: 'secret' }
  const sent = []
  const real = globalThis.fetch
  globalThis.fetch = async (url) => {
    sent.push(String(url))
    return new Response(null, { status: 204 })
  }
  try {
    const beacon = (cookie) =>
      worker.fetch(
        new Request(`https://decks.test/e/${CODE}`, {
          method: 'POST',
          headers: { Origin: 'https://decks.test', ...(cookie ? { Cookie: cookie } : {}) },
          body: JSON.stringify({ cid: '1.1700000000', sid: '1700000000', events: [{ name: 'deck_open' }] }),
        }),
        e,
      )

    // Locked: still a 204, so the endpoint gives nothing away, but nothing is
    // forwarded — otherwise anyone holding the link could stuff the reports.
    assert.equal((await beacon()).status, 204)
    assert.deepEqual(sent, [])

    const cookie = cookieFrom(await unlock(CODE, e))
    assert.equal((await beacon(cookie)).status, 204)
    assert.equal(sent.length, 1)
    assert.match(sent[0], /google-analytics\.com\/mp\/collect/)
  } finally {
    globalThis.fetch = real
  }
})

// ── Game previews ────────────────────────────────────────────────────────

const GAME_CODE = 'big-boss-demo'
const GAME = {
  id: 'big-boss-demo',
  title: 'Big Boss demo',
  kind: 'game',
  entry: 'index.html',
  fileCount: 3,
  files: ['build/game.wasm', 'index.html', 'loader.js'],
  version: 'g1',
}
const GAME_FILES = {
  [fileKey(GAME.id, GAME.version, 'index.html')]: bytes('<!doctype html><title>Demo</title><script src="loader.js"></script>'),
  [fileKey(GAME.id, GAME.version, 'loader.js')]: bytes('WebAssembly.instantiateStreaming(fetch("build/game.wasm"))'),
  [fileKey(GAME.id, GAME.version, 'build/game.wasm')]: new Uint8Array([0x00, 0x61, 0x73, 0x6d]).buffer,
}

const gameEnv = (over = {}) =>
  env({
    links: { [GAME_CODE]: { deck: GAME.id, note: 'Terry' } },
    decks: [GAME],
    files: GAME_FILES,
    ...over,
  })

test('a game preview is served like a website, file by file', async () => {
  const e = gameEnv()
  assert.equal((await get(`/d/${GAME_CODE}`, e)).status, 302)
  const entry = await get(`/d/${GAME_CODE}/`, e)
  assert.equal(entry.status, 200)
  assert.match(entry.headers.get('Content-Type'), /text\/html/)
  assert.equal((await get(`/d/${GAME_CODE}/loader.js`, e)).status, 200)
})

test('a game gets the WebAssembly content type, not octet-stream', async () => {
  // Without exactly application/wasm the browser refuses
  // WebAssembly.instantiateStreaming, so the game never starts.
  const res = await get(`/d/${GAME_CODE}/build/game.wasm`, gameEnv())
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Content-Type'), 'application/wasm')
})

test('a game may compile WebAssembly and start workers; a website may not', async () => {
  const game = (await get(`/d/${GAME_CODE}/`, gameEnv())).headers.get('Content-Security-Policy')
  assert.match(game, /script-src [^;]*'wasm-unsafe-eval'/)
  assert.match(game, /worker-src [^;]*blob:/)
  // The narrow form only: plain 'unsafe-eval' would also permit eval().
  assert.ok(!/'unsafe-eval'/.test(game.replace(/'wasm-unsafe-eval'/g, '')), game)

  const site = (await get(`/d/${SITE_CODE}/`, siteEnv())).headers.get('Content-Security-Policy')
  assert.ok(!site.includes('wasm-unsafe-eval'), site)
  assert.ok(!site.includes('worker-src'), site)
})

test('a game is locked by its passphrase exactly as a deck is', async () => {
  const e = gameEnv({ links: { [GAME_CODE]: { deck: GAME.id, pass: PASS } } })
  // The page asks; the engine's own files give nothing away.
  const asked = await get(`/d/${GAME_CODE}/`, e)
  assert.equal(asked.status, 200) // the form itself; 401 is a wrong attempt
  assert.match(await asked.text(), /passphrase/i)
  assert.equal((await get(`/d/${GAME_CODE}/build/game.wasm`, e)).status, 404)
  assert.equal((await get(`/d/${GAME_CODE}/loader.js`, e)).status, 404)

  assert.equal((await unlock(GAME_CODE, e)).status, 303)
})

test('a game preview is kept out of search engines and out of frames', async () => {
  const res = await get(`/d/${GAME_CODE}/`, gameEnv())
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive')
  assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer')
  // Framing is refused by the CSP rather than by X-Frame-Options.
  assert.match(res.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/)
})
