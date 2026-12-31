/**
 * Pitch-deck Worker (Cloudflare Workers).
 *
 * Serves one link per deck, each behind its own passphrase:
 *
 * Slides decks (a PowerPoint or PDF converted to images):
 *   GET /d/<code>          a Kato.8-branded slide viewer for the link's deck
 *   GET /d/<code>/<n>.jpg  slide n, only while the link is on
 *
 * Website decks (a hand-built static site, served as is):
 *   GET /d/<code>          302 to /d/<code>/ (the site's relative URLs need it)
 *   GET /d/<code>/         the site's index.html
 *   GET /d/<code>/<path>   one of the site's files, only while the link is on
 *
 * Decks are uploaded (slide images, see scripts/convert.mjs; or site files)
 * into the SLIDES KV namespace, and links live in DECKS; layout in
 * src/deck.js. Neither namespace is in this repo (which is public), so the
 * decks themselves can't be read out of the code.
 *
 * The <code> is a readable name, usually the deck's own id — /d/last-light —
 * so a link can be read out over a call. It is not a secret and is meant to
 * be guessable. What keeps a deck private is its passphrase (src/gate.js):
 * until that's entered the link shows only a passphrase form, and the deck's
 * own files 404 like any other unknown path.
 *
 *   POST /d/<code>/__unlock   the form; sets a cookie scoped to this link
 *
 * So a link with no passphrase at all is, in effect, a public deck.
 *
 * Unknown, malformed and switched-off links all get the same 404, and the
 * passphrase form names neither the deck's title nor the note behind it. A
 * guessed address that does exist does show a form rather than the 404, so
 * guessing can reveal that something lives at that name — only that. Every
 * response is marked noindex, and public/robots.txt disallows everything.
 *
 * Manage decks and links with the sandbox's /__decks panel or
 * scripts/deck.mjs (see README.md).
 */

import { CODE_RE, SITE_ENTRY, contentType, deckKind, fileKey, imageKey, isFileDeck, isSitePath, manifestKey } from './deck.js'
import {
  MAX_PASS_LENGTH,
  allowAttempt,
  clearCookie,
  isLocked,
  isUnlocked,
  passMatches,
  resetAttempts,
  unlockCookie,
} from './gate.js'
import { MAX_BODY, allow, buildPayload, gaEnabled, parseBeacon, sendToGa } from './analytics.js'

// The analytics script (public/track.js). Added to every deck page: the
// viewer's own page, and website decks' entry HTML (injected on the way out).
const TRACK_TAG = '<script src="/track.js" defer></script>'

const BASE_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

const PAGE_HEADERS = {
  ...BASE_HEADERS,
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'Content-Security-Policy': [
    "default-src 'none'",
    "img-src 'self'",
    "script-src 'self'",
    // Analytics beacons go to this Worker (POST /e/<code>), never to Google.
    "connect-src 'self'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; '),
}

// The passphrase form is the one page on the Worker that posts anywhere, so
// it gets the only policy that permits it.
const FORM_HEADERS = {
  ...PAGE_HEADERS,
  'Content-Security-Policy': PAGE_HEADERS['Content-Security-Policy'].replace("form-action 'none'", "form-action 'self'"),
}

// Website decks are our own hand-built pages, so they get their own (looser)
// policy: everything from the site itself, plus Google Fonts. Still no inline
// scripts, no other origins, no framing, no forms.
const SITE_CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "media-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

// Game previews are served under the same gate as everything else — the
// passphrase, the cookie, the rate limit and the no-index headers are
// identical. This policy differs from SITE_CSP in exactly two ways, both of
// which a game engine cannot run without:
//
//   'wasm-unsafe-eval'  compiling WebAssembly. The narrow form: it permits
//                       WebAssembly only, NOT eval() or new Function(), which
//                       plain 'unsafe-eval' would also allow.
//   worker-src blob:    engines start their worker threads from a Blob URL.
//
// blob: is also allowed for images and media, which is how engines hand
// decoded textures and audio to the page. Still no other origin, no inline
// script, no framing and no forms.
//
// Not set here: Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy.
// A multi-threaded build needs both for SharedArrayBuffer, but COEP
// require-corp also blocks any subresource without CORP headers, so it has to
// be switched on against a real build rather than guessed at. Check whether
// the export is threaded before adding them.
const GAME_CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const { pathname, origin } = url
    const beacon = pathname.match(/^\/e\/([^/]+)$/)
    if (beacon && request.method === 'POST') return collect(request, env, ctx, beacon[1], origin)

    // The passphrase form posts here. Checked before the read-only methods
    // below, and before isSitePath(), which would read `__unlock` as a file.
    const unlock = pathname.match(/^\/d\/([^/]+)\/__unlock$/)
    if (unlock) {
      if (request.method !== 'POST' || !CODE_RE.test(unlock[1])) return notFound()
      return submitPass(request, env, unlock[1], origin)
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return notFound()

    // rest: undefined for /d/<code>, '' for /d/<code>/, else the path after it.
    const m = pathname.match(/^\/d\/([^/]+)(?:\/(.*))?$/)
    if (!m || !CODE_RE.test(m[1])) return notFound()
    const [, code, rest] = m
    // Anything that couldn't be a slide or a site file (traversal, encoded
    // characters, overlong) is refused before touching KV.
    if (rest && !isSitePath(rest)) return notFound()

    const found = await lookup(env, code)
    if (!found) return notFound()

    if (isLocked(found.link) && !(await isUnlocked(request, code, found.link.pass))) {
      // A page asks for the passphrase. Anything else — a slide, a site's CSS
      // — gets the ordinary 404, so a locked deck gives nothing away in
      // pieces to someone who has the link but not the passphrase.
      return wantsPage(found.deck, rest) ? askForPass(code) : notFound()
    }

    return isFileDeck(found.deck) ? serveSite(env, code, found, rest) : serveSlides(env, code, found, rest)
  },
}

/**
 * Where a link lands once it's open: a website deck needs the trailing slash
 * for its relative URLs, a slides deck doesn't.
 */
const landingFor = (code, deck) => (isFileDeck(deck) ? `/d/${code}/` : `/d/${code}`)

/**
 * Is this request for something a person is looking at (so it should show the
 * passphrase form) rather than a file the page pulls in?
 */
export function wantsPage(deck, rest) {
  if (rest === undefined || rest === '') return true
  return contentType(rest).startsWith('text/html')
}

/**
 * POST /d/<code>/__unlock: the passphrase form. On success, a cookie scoped
 * to this link and a redirect to the deck; otherwise the form again, with the
 * reason. Takes the same 404 as everything else for a link that isn't there.
 */
async function submitPass(request, env, code, origin) {
  // A cross-site form post can only submit a passphrase its author already
  // knows, but there's no reason to accept one.
  if (isCrossSite(request, origin)) return notFound()
  if (Number(request.headers.get('Content-Length') || 0) > 4096) return notFound()

  const found = await lookup(env, code)
  if (!found) return notFound()
  // Nothing to unlock: send them to the deck.
  if (!isLocked(found.link)) return redirectTo(landingFor(code, found.deck))
  if (!allowAttempt(code)) return askForPass(code, 'too-many', 429)

  const form = await request.formData().catch(() => null)
  const typed = form?.get('pass')
  if (typeof typed !== 'string' || !passMatches(typed, found.link.pass)) {
    logGate(code, found.deck, found.link, 'refused')
    return askForPass(code, 'wrong', 401)
  }

  resetAttempts(code)
  logGate(code, found.deck, found.link, 'unlocked')
  const secure = new URL(request.url).protocol === 'https:'
  return redirectTo(landingFor(code, found.deck), await unlockCookie(code, found.link.pass, { secure }))
}

/**
 * Is this submission from another site?
 *
 * Not simply an Origin check. Chrome sends `Origin: null` on a form
 * navigation whenever the page it came from was served with
 * `Referrer-Policy: no-referrer` — which BASE_HEADERS puts on every response
 * here — so the passphrase form's own posts arrive from an opaque origin and
 * an Origin comparison alone refuses every one of them.
 *
 * Sec-Fetch-Site is what actually distinguishes the cases, and every browser
 * that sends `Origin: null` for this reason sends it. Where it's missing
 * (curl, an older browser) fall back to the Origin, still treating the
 * opaque "null" as unknown rather than as a mismatch.
 */
export function isCrossSite(request, origin) {
  const site = request.headers.get('Sec-Fetch-Site')
  if (site) return site !== 'same-origin'
  const from = request.headers.get('Origin')
  return Boolean(from) && from !== 'null' && from !== origin
}

function redirectTo(location, cookie) {
  const headers = { ...BASE_HEADERS, Location: location, 'Cache-Control': 'private, no-store' }
  if (cookie) headers['Set-Cookie'] = cookie
  return new Response(null, { status: 303, headers })
}

/**
 * The passphrase form. Deliberately says nothing about the deck — not its
 * title, not even that the link is a real one — so a forwarded link on its
 * own tells the holder nothing.
 */
export function askForPass(code, error, status = 200) {
  const message = {
    wrong: "That passphrase didn't match. Check it and try again.",
    'too-many': 'Too many tries. Wait a minute and try again.',
  }[error]
  return new Response(
    page(
      'Private deck',
      `<main class="gate">
        <h1>This deck is shared privately</h1>
        <p class="lede">Enter the passphrase that came with your link.</p>
        <form method="post" action="/d/${code}/__unlock">
          <label for="pass">Passphrase</label>
          <input id="pass" name="pass" type="password" required maxlength="${MAX_PASS_LENGTH}"
                 autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" autofocus>
          <button type="submit">View deck</button>
        </form>
        ${message ? `<p class="err" role="alert">${escapeHtml(message)}</p>` : ''}
        <p class="aside">Mislaid the passphrase? Ask your Kato.8 contact.</p>
      </main>`,
    ),
    {
      status,
      // Any cookie that got this far is stale or forged; don't leave it to be
      // sent again on every attempt.
      headers: { ...FORM_HEADERS, 'Set-Cookie': clearCookie(code) },
    },
  )
}

async function serveSlides(env, code, { deck, link }, rest) {
  if (!rest) {
    logView(code, deck, link)
    return new Response(renderViewer(code, deck), { headers: PAGE_HEADERS })
  }

  const slide = rest.match(/^(\d{1,3})\.jpg$/)
  if (!slide) return notFound()
  const n = Number(slide[1])
  if (!(n >= 1 && n <= deck.pages)) return notFound()
  const img = await env.SLIDES.get(imageKey(deck.id, deck.version, n), 'arrayBuffer')
  if (!img) return notFound()
  return new Response(img, {
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'image/jpeg',
      // Short, private cache: a switched-off link stops serving slides
      // within minutes, and a new version uses new URLs anyway (?v=).
      'Cache-Control': 'private, max-age=300',
    },
  })
}

async function serveSite(env, code, { deck, link }, rest) {
  // The site's pages use relative URLs (style.css, assets/x.webp), which
  // only resolve under /d/<code>/ with the trailing slash.
  if (rest === undefined) {
    return new Response(null, {
      status: 302,
      headers: { ...BASE_HEADERS, Location: `/d/${code}/`, 'Cache-Control': 'private, no-store' },
    })
  }

  const file = rest || deck.entry
  // Exact match against the uploaded file list: nothing else is ever read.
  if (!deck.files.includes(file)) return notFound()
  const body = await env.SLIDES.get(fileKey(deck.id, deck.version, file), 'arrayBuffer')
  if (!body) return notFound()

  const type = contentType(file)
  const html = type.startsWith('text/html')
  const entry = file === deck.entry
  if (entry) logView(code, deck, link)
  return new Response(entry ? withTracker(body) : body, {
    headers: {
      ...BASE_HEADERS,
      'Content-Type': type,
      // Pages are never cached, so a switched-off link stops at once; other
      // files briefly, like slides.
      'Cache-Control': html ? 'private, no-store' : 'private, max-age=300',
      // Also sent for non-HTML files: an SVG opened directly is a document.
      'Content-Security-Policy': deckKind(deck) === 'game' ? GAME_CSP : SITE_CSP,
    },
  })
}

/** The site's entry page with the analytics script added before </body>. */
export function withTracker(body) {
  const html = new TextDecoder().decode(body)
  const i = html.toLowerCase().lastIndexOf('</body>')
  return i === -1 ? html + TRACK_TAG : html.slice(0, i) + TRACK_TAG + html.slice(i)
}

/**
 * POST /e/<code>: analytics events from public/track.js (see analytics.js).
 * Always 204, whether the events were sent, dropped or invalid, so the
 * endpoint says nothing about which links exist.
 */
async function collect(request, env, ctx, code, origin) {
  const done = () => new Response(null, { status: 204, headers: { ...BASE_HEADERS, 'Cache-Control': 'no-store' } })
  if (!CODE_RE.test(code)) return done()
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) return done()
  // Same-origin only: the beacon comes from the deck page itself.
  const from = request.headers.get('Origin')
  if (from && from !== origin) return done()
  const beacon = parseBeacon(await request.text().catch(() => ''))
  if (!beacon) return done()
  const found = await lookup(env, code)
  if (!found || !allow(code)) return done()
  // Events only count from a browser that got past the passphrase.
  if (isLocked(found.link) && !(await isUnlocked(request, code, found.link.pass))) return done()
  if (!gaEnabled(env)) return done()
  const payload = buildPayload(beacon, {
    code,
    deck: { ...found.deck, kind: deckKind(found.deck) },
    origin,
    cf: request.cf,
    debug: env.GA_DEBUG === '1',
  })
  const sent = sendToGa(env, payload)
  if (ctx?.waitUntil) ctx.waitUntil(sent)
  else await sent
  return done()
}

/**
 * Visible in the Cloudflare dashboard's Worker logs and `wrangler tail`. The
 * whole code: it's a name, not a secret, and a log that holds it is one you
 * can actually read.
 */
function logView(code, deck, link) {
  console.log(JSON.stringify({ event: 'view', code, deck: deck.id, note: link.note }))
}

/** Passphrase attempts, in the same log as views. */
function logGate(code, deck, link, event) {
  console.log(JSON.stringify({ event, code, deck: deck.id, note: link.note }))
}

/** The link and its deck, or null if either is missing or the link is off. */
async function lookup(env, code) {
  const link = await env.DECKS.get(code, 'json')
  if (!link || link.disabled || typeof link.deck !== 'string') return null
  const deck = await env.SLIDES.get(manifestKey(link.deck), 'json')
  if (!deck || !deck.version) return null
  if (isFileDeck(deck)) {
    const entry = deck.entry || SITE_ENTRY
    if (!Array.isArray(deck.files) || !deck.files.includes(entry)) return null
    return { link, deck: { ...deck, entry } }
  }
  if (!(deck.pages >= 1)) return null
  return { link, deck }
}

function notFound() {
  return new Response(
    page(
      'Link not available',
      `<main class="gone">
        <h1>This link isn't available</h1>
        <p>It may have expired. Please ask your Kato.8 contact for a new one.</p>
      </main>`,
    ),
    { status: 404, headers: PAGE_HEADERS },
  )
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function renderViewer(code, deck) {
  const title = escapeHtml(deck.title || 'Pitch deck')
  const ratio = deck.width > 0 && deck.height > 0 ? `${deck.width} / ${deck.height}` : '16 / 9'
  const base = `/d/${code}/` // code already matched CODE_RE: URL-safe
  const v = encodeURIComponent(deck.version)
  return page(
    deck.title || 'Pitch deck',
    `<main id="viewer" data-base="${base}" data-pages="${deck.pages}" data-v="${v}">
      <h1>${title}</h1>
      <div class="stage" id="stage" style="--ratio: ${ratio}">
        <img id="slide" src="${base}1.jpg?v=${v}" alt="${title}, slide 1 of ${deck.pages}" draggable="false">
        <button class="hit prev" id="hit-prev" aria-label="Previous slide" tabindex="-1"></button>
        <button class="hit next" id="hit-next" aria-label="Next slide" tabindex="-1"></button>
      </div>
      <div class="bar" style="--ratio: ${ratio}">
        <button class="ctl" id="prev" aria-label="Previous slide">&#8592;</button>
        <span class="count" id="count" aria-live="polite">1 / ${deck.pages}</span>
        <button class="ctl" id="next" aria-label="Next slide">&#8594;</button>
        <span class="spacer"></span>
        <button class="ctl" id="fs" aria-label="Full screen" title="Full screen (F)">&#x26F6;</button>
      </div>
      <div class="progress" style="--ratio: ${ratio}"><span id="progress" style="width: ${100 / deck.pages}%"></span></div>
      <p class="hint">Use the arrow keys or click the sides of a slide to move through the deck.</p>
      <div class="scroll" id="scroll" style="--ratio: ${ratio}">
        ${Array.from({ length: deck.pages }, (_, i) => {
          const n = i + 1
          // Only shown on phones (CSS). Lazy images inside a hidden container
          // never load, so desktops don't fetch these twice.
          return `<figure id="s${n}" data-n="${n}"><img src="${base}${n}.jpg?v=${v}" alt="${title}, slide ${n} of ${deck.pages}" loading="${n <= 2 ? 'eager' : 'lazy'}" decoding="async" draggable="false"><figcaption>${n} / ${deck.pages}</figcaption></figure>`
        }).join('\n        ')}
      </div>
    </main>
    ${TRACK_TAG}
    <script src="/viewer.js" defer></script>`,
  )
}

function page(title, main) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>${escapeHtml(title)} · Kato.8 Studios</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root { --dark-cobalt: #1b1b26; --squid-pink: #e5718a; --pearl: #f4f1ec; }
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; }
  body {
    background: var(--dark-cobalt); color: var(--pearl);
    font-family: "Reem Kufi", system-ui, sans-serif;
    display: flex; flex-direction: column; min-height: 100vh;
  }
  header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px clamp(16px, 4vw, 40px);
  }
  header img { height: 44px; width: auto; display: block; }
  .tag {
    font-size: 12px; letter-spacing: .12em; text-transform: uppercase;
    color: var(--squid-pink); border: 1px solid currentColor;
    border-radius: 999px; padding: 4px 12px;
  }
  main { flex: 1; width: 100%; max-width: 1400px; margin: 0 auto; padding: 4px clamp(16px, 4vw, 40px) 20px; }
  h1 { font-weight: 600; font-size: clamp(22px, 3vw, 30px); margin: 0 0 14px; }

  /* Slide fits the width, and the height left after header, title and controls. */
  .stage, .bar, .progress {
    width: min(100%, calc((100vh - 260px) * var(--ratio)));
    min-width: min(100%, 320px); margin: 0 auto;
  }
  .stage {
    position: relative; aspect-ratio: var(--ratio);
    background: #000; border-radius: 12px; overflow: hidden;
    box-shadow: 0 20px 60px rgba(0, 0, 0, .45);
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  }
  .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block; }
  .hit { position: absolute; top: 0; bottom: 0; width: 35%; border: 0; background: none; padding: 0; cursor: pointer; }
  .hit.prev { left: 0; cursor: w-resize; }
  .hit.next { right: 0; cursor: e-resize; }
  .stage:fullscreen { width: 100vw; max-width: none; height: 100vh; aspect-ratio: auto; border-radius: 0; }
  .stage:-webkit-full-screen { width: 100vw; height: 100vh; border-radius: 0; }

  .bar { display: flex; align-items: center; gap: 10px; padding: 12px 2px 8px; }
  .bar .spacer { flex: 1; }
  .ctl {
    appearance: none; border: 1px solid rgba(244, 241, 236, .25); background: transparent; color: var(--pearl);
    font: inherit; font-size: 18px; line-height: 1; width: 40px; height: 36px; border-radius: 8px; cursor: pointer;
  }
  .ctl:hover:not(:disabled) { border-color: var(--squid-pink); color: var(--squid-pink); }
  .ctl:disabled { opacity: .3; cursor: default; }
  .ctl:focus-visible { outline: 2px solid var(--squid-pink); outline-offset: 2px; }
  .count { font-size: 15px; min-width: 64px; text-align: center; font-variant-numeric: tabular-nums; }
  .progress { height: 3px; background: rgba(244, 241, 236, .12); border-radius: 3px; overflow: hidden; }
  .progress span { display: block; height: 100%; background: var(--squid-pink); transition: width .2s; }
  .hint { text-align: center; opacity: .55; font-size: 14px; margin: 14px 0 0; }
  @media (hover: none) { .hint { display: none; } }

  /* Phones: all slides stacked, scroll down. Larger screens: one at a time. */
  .scroll { display: none; }
  @media (max-width: 760px) {
    .stage, .bar, .progress, .hint { display: none; }
    .scroll { display: flex; flex-direction: column; gap: 14px; }
    .scroll figure {
      margin: 0; position: relative; aspect-ratio: var(--ratio);
      background: #000; border-radius: 8px; overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, .35);
      -webkit-touch-callout: none; user-select: none; -webkit-user-select: none;
    }
    .scroll img { width: 100%; height: 100%; display: block; object-fit: contain; }
    .scroll figcaption {
      position: absolute; right: 8px; bottom: 6px; font-size: 11px; line-height: 1.6;
      background: rgba(27, 27, 38, .7); padding: 0 7px; border-radius: 999px;
      font-variant-numeric: tabular-nums;
    }
  }

  .gate { display: grid; place-content: center; text-align: center; padding-top: 6vh; }
  .gate h1 { font-size: clamp(20px, 2.6vw, 26px); }
  .gate .lede { opacity: .7; margin: 0 0 22px; }
  .gate form { display: flex; flex-direction: column; gap: 12px; width: min(100%, 320px); margin: 0 auto; text-align: left; }
  .gate label { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; opacity: .6; }
  .gate input {
    font: inherit; font-size: 17px; letter-spacing: .06em; padding: 11px 13px;
    color: var(--pearl); background: rgba(244, 241, 236, .06);
    border: 1px solid rgba(244, 241, 236, .25); border-radius: 8px;
  }
  .gate input:focus-visible { outline: 2px solid var(--squid-pink); outline-offset: 1px; border-color: transparent; }
  .gate button {
    font: inherit; font-size: 16px; padding: 11px 13px; cursor: pointer;
    color: var(--dark-cobalt); background: var(--squid-pink);
    border: 0; border-radius: 8px;
  }
  .gate button:hover { filter: brightness(1.08); }
  .gate button:focus-visible { outline: 2px solid var(--pearl); outline-offset: 2px; }
  .gate .err { color: var(--squid-pink); font-size: 15px; margin: 14px 0 0; }
  .gate .aside { opacity: .5; font-size: 14px; margin: 26px 0 0; }

  .gone { display: grid; place-content: center; text-align: center; }
  .gone p { opacity: .7; }
  footer { text-align: center; font-size: 13px; opacity: .5; padding: 16px; }
</style>
</head>
<body>
<header>
  <img src="/kato8-logo.png" alt="Kato.8 Studios" width="91" height="44">
  <span class="tag">Confidential</span>
</header>
${main}
<footer>Shared privately by Kato.8 Studios. Please don't pass on the passphrase.</footer>
</body>
</html>`
}
