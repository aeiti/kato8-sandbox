import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import worker, { renderViewer, withTracker } from '../src/index.js'
import { allow, parseBeacon } from '../src/analytics.js'
import { fileKey, imageKey, manifestKey } from '../src/deck.js'

const CODE = 'last-light'
const OFF = 'Off0ff0ff0ff0ff0ff0ff0'
const SITE_CODE = 'Zx9Yw8Vu7Ts6Rq5Po4Nm3L'
const DECK = { id: 'last-light', title: 'Last Light', pages: 3, width: 1920, height: 1080, version: 'v1' }
const SITE = { id: 'usb-site', title: 'USB', kind: 'site', entry: 'index.html', files: ['index.html', 'style.css'], version: 'v2' }
const bytes = (s) => new TextEncoder().encode(s).buffer
const GA = { GA_MEASUREMENT_ID: 'G-TEST123', GA_API_SECRET: 'shh', GA_DEBUG: '0' }

function env(extra = {}) {
  const links = {
    [CODE]: { deck: DECK.id, note: 'Jane Doe at Example Capital' },
    [OFF]: { deck: DECK.id, note: 'Old', disabled: true },
    [SITE_CODE]: { deck: SITE.id, note: 'Sam' },
  }
  const slides = new Map([
    [manifestKey(DECK.id), DECK],
    [manifestKey(SITE.id), SITE],
    [imageKey(DECK.id, DECK.version, 1), bytes('jpg')],
    [fileKey(SITE.id, SITE.version, 'index.html'), bytes('<!doctype html><body><main></main></body></html>')],
    [fileKey(SITE.id, SITE.version, 'style.css'), bytes('body{}')],
  ])
  const ns = (m) => ({ async get(k) { return (m instanceof Map ? m.get(k) : m[k]) ?? null } })
  return { DECKS: ns(links), SLIDES: ns(slides), ...extra }
}

// Stub fetch: records what the Worker sends to Google.
let sent
const realFetch = globalThis.fetch
beforeEach(() => {
  sent = []
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(init.body) })
    return new Response(null, { status: 204 })
  }
})
afterEach(() => {
  globalThis.fetch = realFetch
})

let n = 0
// A fresh client per call keeps the per-link rate limit out of the way,
// except in the rate-limit test.
const beacon = (events, over = {}) => JSON.stringify({ cid: `${++n}.1700000000`, sid: '1700000000', events, ...over })
function post(code, body, { e = env(GA), headers = {}, cf } = {}) {
  const req = new Request(`https://decks.test/e/${code}`, { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...headers } })
  if (cf) Object.defineProperty(req, 'cf', { value: cf })
  return worker.fetch(req, e)
}

test('the viewer page loads the tracker before the viewer and allows same-origin beacons', async () => {
  const html = renderViewer(CODE, DECK)
  assert.ok(html.indexOf('<script src="/track.js" defer></script>') < html.indexOf('<script src="/viewer.js" defer></script>'))
  const res = await worker.fetch(new Request(`https://decks.test/d/${CODE}`), env())
  assert.match(res.headers.get('Content-Security-Policy'), /connect-src 'self'/)
})

test('website decks get the tracker in their entry page only', async () => {
  const page = await (await worker.fetch(new Request(`https://decks.test/d/${SITE_CODE}/`), env())).text()
  assert.equal(page, '<!doctype html><body><main></main><script src="/track.js" defer></script></body></html>')
  const css = await (await worker.fetch(new Request(`https://decks.test/d/${SITE_CODE}/style.css`), env())).text()
  assert.equal(css, 'body{}')
  assert.equal(withTracker(bytes('<p>no body tag')), '<p>no body tag<script src="/track.js" defer></script>')
})

test('events for a live link reach GA with its name, but never the note', async () => {
  const res = await post(CODE, beacon([
    { name: 'deck_open', params: { engagement_time_msec: 5 } },
    { name: 'slide_view', params: { slide_number: 2, nav_method: 'key' } },
  ]), { cf: { country: 'US', regionCode: 'CA', city: 'San Francisco' } })
  assert.equal(res.status, 204)
  assert.equal(sent.length, 1)
  const { url, body } = sent[0]
  assert.equal(url, 'https://www.google-analytics.com/mp/collect?measurement_id=G-TEST123&api_secret=shh')
  assert.match(body.client_id, /^\d+\.1700000000$/)
  assert.deepEqual(body.user_location, { country_id: 'US', region_id: 'US-CA', city: 'San Francisco' })
  assert.deepEqual(body.events.map((e) => e.name), ['deck_open', 'slide_view'])
  const p = body.events[1].params
  assert.equal(p.slide_number, 2)
  assert.equal(p.nav_method, 'key')
  assert.equal(p.deck, 'last-light')
  assert.equal(p.deck_version, 'v1')
  assert.equal(p.deck_kind, 'slides')
  assert.equal(p.slide_total, 3)
  assert.equal(p.link_id, CODE)
  assert.equal(p.session_id, '1700000000')
  assert.equal(p.page_location, 'https://decks.test/deck/last-light')
  assert.equal(body.events[0].params.engagement_time_msec, 5)
  assert.ok(!('debug_mode' in p))
  // The code goes to GA on purpose, as link_id: it's a name, and on its own
  // it opens nothing. The note must not — GA's terms forbid personal data,
  // and a note may name an investor.
  assert.ok(!JSON.stringify(body).includes('Jane'), 'note leaked')
})

test('website deck events are marked as such', async () => {
  await post(SITE_CODE, beacon([{ name: 'section_view', params: { section_id: 'ask', section_label: 'The Ask', section_number: 17 } }]))
  const p = sent[0].body.events[0].params
  assert.equal(p.deck_kind, 'site')
  assert.equal(p.deck, 'usb-site')
  assert.equal(p.section_label, 'The Ask')
  assert.ok(!('slide_total' in p))
})

test('a page cannot pick its own deck, link or location', async () => {
  await post(CODE, beacon([{ name: 'deck_open', params: { deck: 'other', link_id: 'zzzzzz', page_location: 'https://evil.test', note: 'x' } }]))
  const p = sent[0].body.events[0].params
  assert.equal(p.deck, 'last-light')
  assert.equal(p.link_id, CODE)
  assert.equal(p.page_location, 'https://decks.test/deck/last-light')
  assert.ok(!('note' in p))
})

test('switched-off, unknown and malformed links are dropped with the same 204', async () => {
  const body = beacon([{ name: 'deck_open' }])
  for (const code of [OFF, 'Unknown0Unknown0Unknown', 'short', '..%2f']) {
    const res = await post(code, body)
    assert.equal(res.status, 204, code)
  }
  assert.equal(sent.length, 0)
})

test('unknown events, bad params and bad bodies are dropped', async () => {
  const res = await post(CODE, beacon([
    { name: 'purchase', params: { value: 1 } },
    { name: 'slide_view', params: { slide_number: 'two', nav_method: 'teleport', extra: 1 } },
    { name: 'scroll_depth', params: { percent: 33 } },
  ]))
  assert.equal(res.status, 204)
  const events = sent[0].body.events
  assert.deepEqual(events.map((e) => e.name), ['slide_view', 'scroll_depth'])
  assert.ok(!('slide_number' in events[0].params) && !('nav_method' in events[0].params) && !('extra' in events[0].params))
  assert.ok(!('percent' in events[1].params))

  sent = []
  for (const body of ['not json', '{}', beacon([]), beacon([{ name: 'deck_open' }], { cid: 'abc' }), 'x'.repeat(5000)]) await post(CODE, body)
  assert.equal(sent.length, 0)
})

test('beacons from another origin are dropped', async () => {
  await post(CODE, beacon([{ name: 'deck_open' }]), { headers: { Origin: 'https://evil.test' } })
  assert.equal(sent.length, 0)
  await post(CODE, beacon([{ name: 'deck_open' }]), { headers: { Origin: 'https://decks.test' } })
  assert.equal(sent.length, 1)
})

test('without GA settings, events are dropped quietly', async () => {
  assert.equal((await post(CODE, beacon([{ name: 'deck_open' }]), { e: env() })).status, 204)
  assert.equal((await post(CODE, beacon([{ name: 'deck_open' }]), { e: env({ ...GA, GA_MEASUREMENT_ID: '' }) })).status, 204)
  assert.equal(sent.length, 0)
})

test('GA_DEBUG=1 marks events for DebugView', async () => {
  await post(CODE, beacon([{ name: 'deck_open' }]), { e: env({ ...GA, GA_DEBUG: '1' }) })
  assert.equal(sent[0].body.events[0].params.debug_mode, 1)
})

test('GET on the beacon path is a plain 404', async () => {
  assert.equal((await worker.fetch(new Request(`https://decks.test/e/${CODE}`), env(GA))).status, 404)
})

test('each link is rate-limited', () => {
  const t = 1_000_000
  let ok = 0
  for (let i = 0; i < 100; i++) if (allow('rate-test-link', t)) ok++
  assert.equal(ok, 60)
  assert.equal(allow('rate-test-link', t + 5000), true) // refills over time
})

test('beacon parsing caps events per batch', () => {
  const many = Array.from({ length: 50 }, () => ({ name: 'deck_open' }))
  assert.equal(parseBeacon(beacon(many)).events.length, 20)
})
