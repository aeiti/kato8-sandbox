import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker, { renderViewer } from '../src/index.js'
import { imageKey, manifestKey, slugify } from '../src/deck.js'

const CODE = 'q3Zk8V1nT0bXyR5mW2pLcA'
const DECK = { id: 'last-light', title: 'Last Light', pages: 3, width: 1920, height: 1080, version: 'v1' }
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).buffer

/** Fake KV namespaces. `links` → DECKS, `slides` → SLIDES. Records lookups. */
function env({ links = { [CODE]: { deck: DECK.id } }, decks = [DECK], images = true } = {}) {
  const lookups = []
  const slides = new Map()
  for (const d of decks) {
    slides.set(manifestKey(d.id), d)
    if (images) for (let n = 1; n <= d.pages; n++) slides.set(imageKey(d.id, d.version, n), JPEG)
  }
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
  for (const path of ['/', '/d/', '/d/short', `/d/${CODE}/extra`, `/d/${CODE}/1.png`, `/d/${CODE}/1234.jpg`, `/x/${CODE}`, '/d/../../etc']) {
    const e = env()
    const res = await get(path, e)
    assert.equal(res.status, 404, path)
    assert.deepEqual(e.lookups, [], path)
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
