/**
 * Helpers shared by the Worker (src/index.js) and the link tools
 * (scripts/kv.mjs, used by the CLI and the /__decks panel).
 */

// Link codes are 16 random bytes as base64url (22 chars, 128 bits): far too
// many to guess. The pattern is looser so older or hand-made codes still work,
// but anything outside it is rejected before touching KV.
export const CODE_RE = /^[A-Za-z0-9_-]{16,64}$/

// Google Drive file ids are base64url-ish and well over 20 chars.
export const SLIDES_ID_RE = /^[A-Za-z0-9_-]{20,}$/

// How a deck is shown:
//   slides  a native Google Slides deck, via Slides' own embed (best look)
//   file    any other Drive file (PowerPoint, PDF, Keynote export...),
//           via Drive's preview viewer
export const KINDS = ['slides', 'file']

/**
 * Accept a Google Slides or Drive link (or a bare file id) and return
 * { id, kind }, or null if it isn't one.
 *
 * - docs.google.com/presentation/d/<id>/...           → slides
 * - ...presentation/d/<id>/edit?...rtpof=true...       → file (a PowerPoint
 *   file stored in Drive and opened in Slides' Office mode: Slides' embed
 *   doesn't work for these)
 * - drive.google.com/file/d/<id>/... , open?id=<id>    → file
 * - a bare id                                          → fallbackKind
 */
export function parseDeck(input, fallbackKind = 'slides') {
  const s = String(input ?? '').trim()
  let m = s.match(/\/presentation\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/)
  if (m) return valid(m[1], /[?&]rtpof=true\b/.test(s) ? 'file' : 'slides')
  m = s.match(/drive\.google\.com\/(?:file\/(?:u\/\d+\/)?d\/|open\?(?:.*&)?id=)([A-Za-z0-9_-]+)/)
  if (m) return valid(m[1], 'file')
  return valid(s, KINDS.includes(fallbackKind) ? fallbackKind : 'slides')
}

function valid(id, kind) {
  return SLIDES_ID_RE.test(id) ? { id, kind } : null
}

/** Kept for callers that only need the id. */
export function parseSlidesId(input) {
  return parseDeck(input)?.id ?? null
}

/** The iframe URL for a stored deck ({ slides: id, kind }). */
export function embedUrl(deck) {
  if (deck.kind === 'file') return `https://drive.google.com/file/d/${deck.slides}/preview`
  return `https://docs.google.com/presentation/d/${deck.slides}/embed?start=false&loop=false&delayms=3000`
}

/** Where the owner edits it (used by the admin panel). */
export function editUrl(deck) {
  if (deck.kind === 'file') return `https://drive.google.com/file/d/${deck.slides}/view`
  return `https://docs.google.com/presentation/d/${deck.slides}/edit`
}
