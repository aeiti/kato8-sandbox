/**
 * Deck analytics: POST /e/<code> takes a small batch of events from
 * public/track.js and forwards them to GA4 through the Measurement Protocol.
 *
 * The page never talks to Google. The Worker:
 *   - accepts events only for a live link (anything else is dropped, and the
 *     response is the same 204 either way, so it can't be used to test links);
 *   - keeps only known events and parameters (EVENTS below), with types and
 *     lengths enforced;
 *   - replaces the link code with `link_id`, a 6-character prefix that can't
 *     open the deck (the same prefix the view logs use). The link's note is
 *     never sent: GA's terms forbid personal data, and the note usually names
 *     the investor. The /__decks panel shows which link_id is whose;
 *   - adds `deck`, `deck_version` and `deck_kind` itself, so a page can't
 *     claim to be another deck;
 *   - sets page_location to /deck/<deck-id> on the Worker's host, so no
 *     code ever reaches GA;
 *   - adds rough location from Cloudflare (country/region/city), since GA
 *     can't see the visitor's IP.
 *
 * Without GA_MEASUREMENT_ID and GA_API_SECRET (local dev, tests) events are
 * validated and dropped. GA_DEBUG=1 marks events for GA's DebugView.
 */

export const LINK_ID_LENGTH = 6
export const linkId = (code) => code.slice(0, LINK_ID_LENGTH)

export const MAX_BODY = 4096
const MAX_EVENTS = 20

const int = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : undefined)
const num = (min, max) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : undefined)
const str = (max) => (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const oneOf = (...ok) => (v) => (ok.includes(v) ? v : undefined)

const SECONDS = num(0, 86400)
const SLIDE = int(1, 999)

/** Allowed events and their parameters. Anything else is dropped. */
export const EVENTS = {
  deck_open: {},
  slide_view: { slide_number: SLIDE, nav_method: oneOf('open', 'key', 'click', 'swipe', 'scroll', 'hash') },
  slide_time: { slide_number: SLIDE, seconds: SECONDS },
  section_view: { section_id: str(40), section_label: str(60), section_number: int(1, 999) },
  section_time: { section_id: str(40), seconds: SECONDS },
  scroll_depth: { percent: oneOf(25, 50, 75, 100) },
  deck_complete: { seconds_total: SECONDS },
  fullscreen_on: { slide_number: SLIDE },
  outbound_click: { url_host: str(100), label: str(60) },
  deck_leave: { seconds_visible: SECONDS, furthest: int(1, 999) },
}

const CLIENT_ID = /^[0-9]{1,12}\.[0-9]{1,13}$/
const SESSION_ID = /^[0-9]{1,13}$/

/**
 * Validate a beacon body: { cid, sid, events: [{ name, params }] }.
 * Returns { clientId, sessionId, events } or null. Each event keeps only
 * its allowed params, plus engagement_time_msec (capped), which GA needs
 * to count engaged time.
 */
export function parseBeacon(text) {
  if (typeof text !== 'string' || text.length > MAX_BODY) return null
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return null
  }
  if (!body || typeof body !== 'object') return null
  const { cid, sid, events } = body
  if (typeof cid !== 'string' || !CLIENT_ID.test(cid)) return null
  if (typeof sid !== 'string' || !SESSION_ID.test(sid)) return null
  if (!Array.isArray(events)) return null
  const out = []
  for (const e of events.slice(0, MAX_EVENTS)) {
    const spec = e && typeof e.name === 'string' && Object.hasOwn(EVENTS, e.name) ? EVENTS[e.name] : null
    if (!spec) continue
    const given = e.params && typeof e.params === 'object' ? e.params : {}
    const params = {}
    for (const [k, check] of Object.entries(spec)) {
      const v = check(given[k])
      if (v !== undefined) params[k] = v
    }
    const ms = int(0, 3_600_000)(given.engagement_time_msec)
    if (ms !== undefined) params.engagement_time_msec = ms
    out.push({ name: e.name, params })
  }
  return out.length ? { clientId: cid, sessionId: sid, events: out } : null
}

/** The Measurement Protocol payload for a validated beacon. */
export function buildPayload({ clientId, sessionId, events }, { code, deck, origin, cf = {}, debug = false }) {
  const kind = deck.kind === 'site' ? 'site' : 'slides'
  const shared = {
    deck: deck.id,
    deck_version: String(deck.version),
    deck_kind: kind,
    link_id: linkId(code),
    session_id: sessionId,
    page_location: `${origin}/deck/${encodeURIComponent(deck.id)}`,
    page_title: String(deck.title || deck.id).slice(0, 100),
    ...(kind === 'slides' ? { slide_total: deck.pages } : {}),
    ...(debug ? { debug_mode: 1 } : {}),
  }
  const payload = {
    client_id: clientId,
    events: events.map(({ name, params }) => ({ name, params: { ...params, ...shared } })),
  }
  const location = {}
  if (typeof cf.country === 'string') location.country_id = cf.country
  if (typeof cf.country === 'string' && typeof cf.regionCode === 'string') location.region_id = `${cf.country}-${cf.regionCode}`
  if (typeof cf.city === 'string') location.city = cf.city
  if (Object.keys(location).length) payload.user_location = location
  return payload
}

/**
 * Best-effort per-link limit, per Worker instance: a burst of 60 events,
 * refilling at one a second. Plenty for real reading; it stops a runaway
 * or hostile page from flooding the property.
 */
const buckets = new Map()
export function allow(code, now = Date.now()) {
  if (buckets.size > 5000) buckets.clear()
  const b = buckets.get(code) || { tokens: 60, at: now }
  b.tokens = Math.min(60, b.tokens + Math.max(0, now - b.at) / 1000)
  b.at = now
  buckets.set(code, b)
  if (b.tokens < 1) return false
  b.tokens -= 1
  return true
}

export function gaEnabled(env) {
  return (
    typeof env.GA_MEASUREMENT_ID === 'string' &&
    /^G-[A-Z0-9]+$/.test(env.GA_MEASUREMENT_ID) &&
    typeof env.GA_API_SECRET === 'string' &&
    env.GA_API_SECRET.length > 0
  )
}

export function sendToGa(env, payload) {
  const url =
    'https://www.google-analytics.com/mp/collect' +
    `?measurement_id=${encodeURIComponent(env.GA_MEASUREMENT_ID)}&api_secret=${encodeURIComponent(env.GA_API_SECRET)}`
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(
    (res) => {
      if (!res.ok) console.log(JSON.stringify({ event: 'ga_error', status: res.status }))
    },
    (err) => console.log(JSON.stringify({ event: 'ga_error', error: String(err) })),
  )
}
