/**
 * Per-link passphrases for deck links.
 *
 * A link's code (128 random bits in the URL) says *which* deck to open; its
 * passphrase says *who* may open it. The code alone is a capability — forward
 * the URL and the deck goes with it — so each investor's link also carries a
 * short passphrase, sent to them separately. Links made before passphrases
 * existed, and links deliberately made without one, have no `pass` and open
 * straight away.
 *
 * Unlocking sets a cookie scoped to that one link (`Path=/d/<code>`), so
 * unlocking one investor's link does nothing for anyone else's.
 *
 * **No server-side secret.** The cookie is signed with a key derived from the
 * link's code and its passphrase, both of which the Worker reads from KV on
 * every request. So there's nothing to deploy with `wrangler secret put`, and
 * changing a passphrase invalidates every cookie issued under the old one.
 * Forging a cookie needs the passphrase, and anyone holding that can simply
 * type it in.
 *
 * Both halves have to leak for a deck to leak: the link and the passphrase.
 */

// How long an unlocked browser stays unlocked. Long enough to read a deck
// over an afternoon, short enough that a borrowed laptop doesn't stay open.
export const UNLOCK_TTL_SECONDS = 12 * 60 * 60

export const COOKIE_NAME = 'k8d'

// Generated passphrases: 12 characters as XXXX-XXXX-XXXX, from an alphabet
// with no I, L, O, U, 0 or 1, so nothing is ambiguous read down a phone.
// 30^12 is about 59 bits, far too many to guess at the rate the gate allows.
export const PASS_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
const GENERATED_RE = /^[2-9A-HJ-NP-TV-Z]{4}-[2-9A-HJ-NP-TV-Z]{4}-[2-9A-HJ-NP-TV-Z]{4}$/

export const MAX_PASS_LENGTH = 120

/**
 * A new passphrase in the generated shape. `bytes` is injectable for tests;
 * by default it's crypto-strong randomness.
 */
export function generatePass(random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const out = []
  // Rejection sampling: 256 isn't a multiple of 30, so the top bytes would
  // otherwise favour the start of the alphabet.
  const limit = Math.floor(256 / PASS_ALPHABET.length) * PASS_ALPHABET.length
  while (out.length < 12) {
    for (const b of random(16)) {
      if (b >= limit || out.length >= 12) continue
      out.push(PASS_ALPHABET[b % PASS_ALPHABET.length])
    }
  }
  return `${out.slice(0, 4).join('')}-${out.slice(4, 8).join('')}-${out.slice(8, 12).join('')}`
}

/** A passphrase as stored: trimmed, and refused if empty or too long. */
export function cleanPass(input) {
  const pass = String(input ?? '').trim()
  if (!pass) throw new Error('The passphrase is empty.')
  if (pass.length > MAX_PASS_LENGTH) throw new Error(`Keep the passphrase under ${MAX_PASS_LENGTH} characters.`)
  return pass
}

/** Does this link need a passphrase? */
export const isLocked = (link) => typeof link?.pass === 'string' && link.pass.length > 0

/**
 * Whether what someone typed matches the link's passphrase.
 *
 * A generated passphrase is matched loosely — case and dashes are only there
 * to be read aloud — so `k7f2 9qxm3bvt` opens `K7F2-9QXM-3BVT`. A passphrase
 * someone chose by hand is matched exactly, apart from surrounding spaces,
 * since its case and punctuation may be deliberate.
 */
export function passMatches(typed, stored) {
  if (typeof stored !== 'string' || !stored) return false
  const input = String(typed ?? '').trim()
  if (timingSafeEqual(input, stored)) return true
  if (!GENERATED_RE.test(stored)) return false
  const loosen = (s) => s.toUpperCase().replace(/[^0-9A-Z]/g, '')
  return timingSafeEqual(loosen(input), loosen(stored))
}

/** Compares two strings without leaking where they first differ. */
function timingSafeEqual(a, b) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  // Length is not secret (and a passphrase's isn't interesting), but the
  // comparison below needs equal lengths to stay constant-time.
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

/**
 * The HMAC key for one link: its code and passphrase. Changing either makes
 * every cookie signed under the old pair unverifiable, which is what we want
 * when a passphrase is rotated.
 */
function keyFor(code, pass) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${code}|${pass}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

const b64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** `<expiry>.<signature>`: what the cookie holds. */
async function mint(code, pass, expires) {
  const key = await keyFor(code, pass)
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${code}|${expires}`))
  return `${expires}.${b64url(sig)}`
}

/**
 * The Set-Cookie for a freshly unlocked link. Scoped to this link's path, so
 * it is never sent with another link's requests; `secure` is left off over
 * plain HTTP so `wrangler dev` on 127.0.0.1 works.
 */
export async function unlockCookie(code, pass, { secure = true, now = Date.now() } = {}) {
  const expires = Math.floor(now / 1000) + UNLOCK_TTL_SECONDS
  const value = await mint(code, pass, expires)
  return [
    `${COOKIE_NAME}=${value}`,
    `Path=/d/${code}`,
    `Max-Age=${UNLOCK_TTL_SECONDS}`,
    'HttpOnly',
    'SameSite=Lax',
    secure ? 'Secure' : null,
  ]
    .filter(Boolean)
    .join('; ')
}

/** Clears the cookie (used when a stale one is rejected). */
export const clearCookie = (code) => `${COOKIE_NAME}=; Path=/d/${code}; Max-Age=0; HttpOnly; SameSite=Lax`

/** Is this request already unlocked for `code`? */
export async function isUnlocked(request, code, pass, now = Date.now()) {
  const raw = readCookie(request.headers.get('Cookie'), COOKIE_NAME)
  if (!raw) return false
  const dot = raw.indexOf('.')
  if (dot === -1) return false
  const expires = Number(raw.slice(0, dot))
  if (!Number.isSafeInteger(expires) || expires * 1000 <= now) return false
  const sig = raw.slice(dot + 1)
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(sig)) return false
  const expected = await mint(code, pass, expires)
  return timingSafeEqual(raw, expected)
}

function readCookie(header, name) {
  for (const part of String(header ?? '').split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim()
  }
  return null
}

/**
 * Guesses allowed per link: 10 to start, then one more every 30 seconds.
 * Per isolate rather than global — Cloudflare may run several — but even
 * every isolate at full tilt is nothing against a 59-bit passphrase, and it
 * keeps a hand-chosen one out of reach of a quick script.
 */
const attempts = new Map()
const MAX_ATTEMPTS = 10
const REFILL_SECONDS = 30

export function allowAttempt(code, now = Date.now()) {
  if (attempts.size > 5000) attempts.clear()
  const b = attempts.get(code) || { tokens: MAX_ATTEMPTS, at: now }
  b.tokens = Math.min(MAX_ATTEMPTS, b.tokens + Math.max(0, now - b.at) / (REFILL_SECONDS * 1000))
  b.at = now
  attempts.set(code, b)
  if (b.tokens < 1) return false
  b.tokens -= 1
  return true
}

/** Forgets the rate limit for a link once its passphrase is accepted. */
export const resetAttempts = (code) => attempts.delete(code)
