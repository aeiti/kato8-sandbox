/**
 * Pitch-deck Worker (Cloudflare Workers).
 *
 * Serves unlisted investor links: GET /d/<code> shows a Kato.8-branded page
 * that embeds a Google Slides deck. Edits made in Slides show up live.
 *
 * The code → deck mapping lives in the DECKS KV namespace, never in this
 * repo (which is public), so the links can't be found by reading the code.
 * Each KV entry is JSON (also stored as the key's metadata, so the CLI can
 * list everything in one call):
 *
 *   { "title": "Seed round deck", "slides": "<Drive file id>", "kind": "slides"|"file",
 *     "note": "who it's for (optional)", "disabled": false, "created": "..." }
 *
 * Unknown, malformed and disabled codes all get the same 404, so a visitor
 * can't tell a switched-off link from one that never existed. Every
 * response is marked noindex, and public/robots.txt disallows everything.
 *
 * Manage links with scripts/deck.mjs (see README.md).
 */

import { CODE_RE, SLIDES_ID_RE, editUrl, embedUrl } from './deck.js'

const BASE_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': [
    "default-src 'none'",
    "img-src 'self'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    'frame-src https://docs.google.com https://drive.google.com',
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; '),
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return notFound()

    const { pathname } = new URL(request.url)
    const m = pathname.match(/^\/d\/([^/]+)\/?$/)
    if (!m || !CODE_RE.test(m[1])) return notFound()

    const deck = await env.DECKS.get(m[1], 'json')
    if (!deck || deck.disabled || !SLIDES_ID_RE.test(deck.slides ?? '')) return notFound()

    // Visible in the Cloudflare dashboard's Worker logs and `wrangler tail`.
    // Only a prefix of the code, so logs don't hold working links.
    console.log(JSON.stringify({ event: 'view', code: m[1].slice(0, 6), title: deck.title, note: deck.note }))

    return html(renderDeck(deck), 200)
  },
}

function html(body, status) {
  return new Response(body, {
    status,
    headers: { ...BASE_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
  })
}

function notFound() {
  return html(
    page(
      'Link not available',
      `<main class="gone">
        <h1>This link isn't available</h1>
        <p>It may have expired. Please ask your Kato.8 contact for a new one.</p>
      </main>`,
    ),
    404,
  )
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function renderDeck(deck) {
  const title = escapeHtml(deck.title || 'Pitch deck')
  return page(
    deck.title || 'Pitch deck',
    `<main>
      <h1>${title}</h1>
      <div class="frame">
        <iframe src="${escapeHtml(embedUrl(deck))}" title="${title}"
          allowfullscreen referrerpolicy="no-referrer"></iframe>
      </div>
      <p class="hint">${
        deck.kind === 'file'
          ? 'Scroll inside the deck to move through the slides, or use the pop-out button at its top right to view it larger.'
          : "Use the full-screen button in the deck's toolbar to present."
      }<br>Deck not showing? <a href="${escapeHtml(editUrl(deck))}" target="_blank" rel="noopener noreferrer">Open it directly</a>.</p>
    </main>`,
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
  main { flex: 1; width: 100%; max-width: 1280px; margin: 0 auto; padding: 8px clamp(16px, 4vw, 40px) 24px; }
  h1 { font-weight: 600; font-size: clamp(22px, 3vw, 32px); margin: 0 0 16px; }
  .frame {
    position: relative; width: min(100%, calc((100vh - 220px) * 16 / 9));
    min-width: min(100%, 320px); aspect-ratio: 16 / 9; margin: 0 auto;
    border-radius: 12px; overflow: hidden; background: #000;
    box-shadow: 0 20px 60px rgba(0, 0, 0, .45);
  }
  .frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
  .hint { text-align: center; opacity: .6; font-size: 14px; margin: 14px 0 0; line-height: 1.6; }
  .hint a { color: var(--squid-pink); }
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
<footer>Shared privately by Kato.8 Studios. Please don't forward this link.</footer>
</body>
</html>`
}
