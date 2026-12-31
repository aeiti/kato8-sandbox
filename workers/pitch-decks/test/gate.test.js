import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_PASS_LENGTH,
  UNLOCK_TTL_SECONDS,
  allowAttempt,
  cleanPass,
  clearCookie,
  generatePass,
  isLocked,
  isUnlocked,
  passMatches,
  resetAttempts,
  unlockCookie,
} from '../src/gate.js'

// Codes are readable names now, so the tests use ones that look like real links.
const CODE = 'last-light'
const withCookie = (value) => new Request('https://decks.test/', { headers: { Cookie: value } })

test('a generated passphrase is 12 characters in three readable groups', () => {
  for (let i = 0; i < 50; i++) {
    const pass = generatePass()
    assert.match(pass, /^[2-9A-HJ-NP-TV-Z]{4}-[2-9A-HJ-NP-TV-Z]{4}-[2-9A-HJ-NP-TV-Z]{4}$/)
    // Nothing that can be misread down a phone.
    assert.ok(!/[ILOU01]/.test(pass), pass)
  }
})

test('generated passphrases differ', () => {
  const seen = new Set(Array.from({ length: 200 }, () => generatePass()))
  assert.equal(seen.size, 200)
})

test('every character of the alphabet can come up', () => {
  // Catches a sampling bug that silently narrows the alphabet (and with it
  // the passphrase's strength).
  const seen = new Set(Array.from({ length: 3000 }, () => generatePass()).join('').replace(/-/g, ''))
  assert.equal(seen.size, 30)
})

test('a generated passphrase is matched however it is typed', () => {
  const pass = 'K7F2-9QXM-3BVT'
  for (const typed of [pass, pass.toLowerCase(), 'k7f29qxm3bvt', ' K7F2 9QXM 3BVT ', 'K7F2–9QXM–3BVT']) {
    assert.ok(passMatches(typed, pass), typed)
  }
})

test('a wrong passphrase never matches', () => {
  const pass = 'K7F2-9QXM-3BVT'
  for (const typed of ['', '  ', 'K7F2-9QXM-3BVX', 'K7F2-9QXM', 'nope', 'K7F29QXM3BVTZ']) {
    assert.equal(passMatches(typed, pass), false, JSON.stringify(typed))
  }
})

test('a hand-chosen passphrase is matched exactly, apart from outside spaces', () => {
  const pass = 'Last Light 2027!'
  assert.ok(passMatches(pass, pass))
  assert.ok(passMatches(`  ${pass}  `, pass))
  // Not loosened: its case and punctuation may be deliberate.
  assert.equal(passMatches('last light 2027!', pass), false)
  assert.equal(passMatches('LastLight2027', pass), false)
})

test('nothing matches a link with no passphrase', () => {
  for (const stored of [undefined, null, '', 0]) assert.equal(passMatches('anything', stored), false)
})

test('isLocked only counts a non-empty passphrase', () => {
  assert.ok(isLocked({ pass: 'K7F2-9QXM-3BVT' }))
  for (const link of [{}, { pass: '' }, { pass: null }, null, undefined]) assert.equal(isLocked(link), false)
})

test('cleanPass trims, and refuses an empty or overlong passphrase', () => {
  assert.equal(cleanPass('  hello  '), 'hello')
  assert.throws(() => cleanPass('   '), /empty/)
  assert.throws(() => cleanPass(undefined), /empty/)
  assert.throws(() => cleanPass('x'.repeat(MAX_PASS_LENGTH + 1)), /under/)
  assert.equal(cleanPass('x'.repeat(MAX_PASS_LENGTH)).length, MAX_PASS_LENGTH)
})

test('a cookie minted for a link unlocks that link', async () => {
  const pass = 'K7F2-9QXM-3BVT'
  const header = await unlockCookie(CODE, pass)
  const value = header.split(';')[0].slice('k8d='.length)
  assert.ok(await isUnlocked(withCookie(`k8d=${value}`), CODE, pass))
  // Alongside other cookies too.
  assert.ok(await isUnlocked(withCookie(`other=1; k8d=${value}; third=x`), CODE, pass))
})

test('the cookie is scoped to its own link and marked HttpOnly', async () => {
  const header = await unlockCookie(CODE, 'K7F2-9QXM-3BVT')
  assert.ok(header.includes(`Path=/d/${CODE}`))
  assert.ok(header.includes('HttpOnly'))
  assert.ok(header.includes('SameSite=Lax'))
  assert.ok(header.includes('Secure'))
  assert.ok(header.includes(`Max-Age=${UNLOCK_TTL_SECONDS}`))
})

test('Secure is left off over plain HTTP, so wrangler dev works', async () => {
  const header = await unlockCookie(CODE, 'K7F2-9QXM-3BVT', { secure: false })
  assert.ok(!header.includes('Secure'))
})

test("a cookie does not unlock another link, or the same link's new passphrase", async () => {
  const pass = 'K7F2-9QXM-3BVT'
  const value = (await unlockCookie(CODE, pass)).split(';')[0].slice('k8d='.length)
  const other = 'phantom-rift'
  assert.equal(await isUnlocked(withCookie(`k8d=${value}`), other, pass), false)
  assert.equal(await isUnlocked(withCookie(`k8d=${value}`), CODE, 'ROTA-TEDN-EWPA'), false)
})

test('an expired cookie no longer unlocks', async () => {
  const pass = 'K7F2-9QXM-3BVT'
  const long_ago = Date.now() - (UNLOCK_TTL_SECONDS + 60) * 1000
  const value = (await unlockCookie(CODE, pass, { now: long_ago })).split(';')[0].slice('k8d='.length)
  assert.equal(await isUnlocked(withCookie(`k8d=${value}`), CODE, pass), false)
  // …but it did while it was fresh.
  assert.ok(await isUnlocked(withCookie(`k8d=${value}`), CODE, pass, long_ago + 1000))
})

test('a tampered or junk cookie does not unlock', async () => {
  const pass = 'K7F2-9QXM-3BVT'
  const header = await unlockCookie(CODE, pass)
  const value = header.split(';')[0].slice('k8d='.length)
  const [expires, sig] = value.split('.')
  const forged = [
    '',
    'nonsense',
    `${expires}.`,
    `${Number(expires) + 86400}.${sig}`, // extended expiry, old signature
    `${expires}.${sig.slice(0, -1)}A`,
    `${expires}.${'A'.repeat(200)}`,
    `9e99.${sig}`,
  ]
  for (const v of forged) {
    assert.equal(await isUnlocked(withCookie(`k8d=${v}`), CODE, pass), false, JSON.stringify(v))
  }
  assert.equal(await isUnlocked(new Request('https://decks.test/'), CODE, pass), false)
})

test('clearCookie expires the cookie on the same path', () => {
  const header = clearCookie(CODE)
  assert.ok(header.includes(`Path=/d/${CODE}`))
  assert.ok(header.includes('Max-Age=0'))
})

test('guesses run out, then come back slowly', () => {
  const code = 'rate-limit-test-code-1'
  resetAttempts(code)
  const now = Date.now()
  for (let i = 0; i < 10; i++) assert.ok(allowAttempt(code, now), `attempt ${i + 1}`)
  assert.equal(allowAttempt(code, now), false)
  // A second later is still too soon; half a minute buys exactly one more.
  assert.equal(allowAttempt(code, now + 1000), false)
  assert.ok(allowAttempt(code, now + 30_000))
  assert.equal(allowAttempt(code, now + 30_000), false)
})

test('one link running out of guesses does not stop another', () => {
  const a = 'rate-limit-test-code-a'
  const b = 'rate-limit-test-code-b'
  resetAttempts(a)
  resetAttempts(b)
  const now = Date.now()
  for (let i = 0; i < 10; i++) allowAttempt(a, now)
  assert.equal(allowAttempt(a, now), false)
  assert.ok(allowAttempt(b, now))
})
