import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../src/index.js'
import { parseDeck, parseSlidesId, embedUrl, editUrl } from '../src/deck.js'

const SLIDES = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abc'
const CODE = 'q3Zk8V1nT0bXyR5mW2pLcA'

function env(entries = {}) {
  const lookups = []
  return {
    lookups,
    DECKS: {
      async get(key, type) {
        lookups.push(key)
        assert.equal(type, 'json')
        return entries[key] ?? null
      },
    },
  }
}

const get = (path, e, method = 'GET') => worker.fetch(new Request(`https://decks.test${path}`, { method }), e)

test('a live code shows the deck embedded', async () => {
  const res = await get(`/d/${CODE}`, env({ [CODE]: { title: 'Seed deck', slides: SLIDES } }))
  assert.equal(res.status, 200)
  const body = await res.text()
  assert.ok(body.includes(`src="${embedUrl({ slides: SLIDES }).replaceAll('&', '&amp;')}"`))
  assert.ok(body.includes('docs.google.com/presentation/d/'))
  assert.ok(body.includes('<h1>Seed deck</h1>'))
})

test('a trailing slash still works', async () => {
  const res = await get(`/d/${CODE}/`, env({ [CODE]: { title: 'x', slides: SLIDES } }))
  assert.equal(res.status, 200)
})

test('every response is noindex and uncached', async () => {
  for (const res of [
    await get(`/d/${CODE}`, env({ [CODE]: { title: 'x', slides: SLIDES } })),
    await get('/d/unknown-code-123456', env()),
  ]) {
    assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
    assert.match(res.headers.get('Cache-Control'), /no-store/)
    assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer')
    assert.match(res.headers.get('Content-Security-Policy'), /frame-src https:\/\/docs\.google\.com https:\/\/drive\.google\.com/)
  }
})

test('unknown, disabled and broken entries are indistinguishable 404s', async () => {
  const bodies = []
  const entries = {
    'nope-nope-nope-nope': null,
    offoffoffoffoffoff: { title: 'Secret title', slides: SLIDES, disabled: true },
    badbadbadbadbadbad: { title: 'Secret title', slides: '"><script>' },
  }
  for (const code of Object.keys(entries)) {
    const res = await get(`/d/${code}`, env(entries))
    assert.equal(res.status, 404, code)
    bodies.push(await res.text())
  }
  assert.equal(new Set(bodies).size, 1)
  assert.ok(!bodies[0].includes('Secret title'))
})

test('malformed codes and other paths 404 without a KV lookup', async () => {
  for (const path of ['/', '/d/', '/d/short', '/d/has spaces in it ok', `/d/${CODE}/extra`, `/x/${CODE}`, '/d/../../etc']) {
    const e = env()
    const res = await get(path, e)
    assert.equal(res.status, 404, path)
    assert.deepEqual(e.lookups, [], path)
  }
})

test('non-GET methods 404', async () => {
  const e = env({ [CODE]: { title: 'x', slides: SLIDES } })
  assert.equal((await get(`/d/${CODE}`, e, 'POST')).status, 404)
  assert.deepEqual(e.lookups, [])
})

test('the title is escaped', async () => {
  const res = await get(`/d/${CODE}`, env({ [CODE]: { title: '<img src=x onerror=alert(1)>', slides: SLIDES } }))
  const body = await res.text()
  assert.ok(!body.includes('<img src=x'))
  assert.ok(body.includes('&lt;img src=x onerror=alert(1)&gt;'))
})

test('parseSlidesId accepts the usual Slides links and bare ids', () => {
  for (const s of [
    SLIDES,
    `https://docs.google.com/presentation/d/${SLIDES}/edit?usp=sharing`,
    `https://docs.google.com/presentation/d/${SLIDES}/edit#slide=id.p`,
    `https://docs.google.com/presentation/d/${SLIDES}/present`,
    `https://docs.google.com/presentation/u/1/d/${SLIDES}/view`,
    `  https://docs.google.com/presentation/d/${SLIDES}  `,
  ]) {
    assert.equal(parseSlidesId(s), SLIDES, s)
  }
})

test('parseSlidesId rejects things that are not Slides ids', () => {
  for (const s of ['', 'abc', 'https://example.com/', '"><script>alert(1)</script>', undefined]) {
    assert.equal(parseSlidesId(s), null, String(s))
  }
})

test('a Drive file (PowerPoint, PDF) is shown in Drive\'s viewer', async () => {
  const res = await get(`/d/${CODE}`, env({ [CODE]: { title: 'USB', slides: SLIDES, kind: 'file' } }))
  assert.equal(res.status, 200)
  const body = await res.text()
  assert.ok(body.includes(`src="https://drive.google.com/file/d/${SLIDES}/preview"`))
  assert.ok(!body.includes('docs.google.com/presentation'))
})

test('parseDeck tells native Slides from Drive files', () => {
  const cases = [
    [`https://docs.google.com/presentation/d/${SLIDES}/edit?usp=sharing`, 'slides'],
    // PowerPoint stored in Drive, opened in Slides' Office mode
    [`https://docs.google.com/presentation/d/${SLIDES}/edit?usp=drive_link&ouid=1123&rtpof=true&sd=true`, 'file'],
    [`https://drive.google.com/file/d/${SLIDES}/view?usp=drive_link`, 'file'],
    [`https://drive.google.com/file/u/0/d/${SLIDES}/view`, 'file'],
    [`https://drive.google.com/open?id=${SLIDES}`, 'file'],
  ]
  for (const [url, kind] of cases) assert.deepEqual(parseDeck(url), { id: SLIDES, kind }, url)
})

test('a bare id keeps the kind it was stored with', () => {
  assert.deepEqual(parseDeck(SLIDES, 'file'), { id: SLIDES, kind: 'file' })
  assert.deepEqual(parseDeck(SLIDES), { id: SLIDES, kind: 'slides' })
  assert.deepEqual(parseDeck(SLIDES, 'bogus'), { id: SLIDES, kind: 'slides' })
})

test('editUrl round-trips through parseDeck to the same deck', () => {
  for (const kind of ['slides', 'file']) {
    assert.deepEqual(parseDeck(editUrl({ slides: SLIDES, kind })), { id: SLIDES, kind }, kind)
  }
})
