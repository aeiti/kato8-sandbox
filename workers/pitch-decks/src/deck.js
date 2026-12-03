/**
 * Helpers shared by the Worker (src/index.js) and the CLI (scripts/deck.mjs).
 */

// Link codes are 16 random bytes as base64url (22 chars, 128 bits): far too
// many to guess. The pattern is looser so older or hand-made codes still work,
// but anything outside it is rejected before touching KV.
export const CODE_RE = /^[A-Za-z0-9_-]{16,64}$/

// Google Drive file ids are base64url-ish and well over 20 chars.
export const SLIDES_ID_RE = /^[A-Za-z0-9_-]{20,}$/

/**
 * Accept a Google Slides URL (any of the edit/view/present/embed forms) or a
 * bare file id, and return the file id. Returns null if it isn't one.
 */
export function parseSlidesId(input) {
  const s = String(input ?? '').trim()
  // Allows the account-switcher form: /presentation/u/1/d/<id>
  const m = s.match(/\/presentation\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/)
  const id = m ? m[1] : s
  return SLIDES_ID_RE.test(id) ? id : null
}

export function embedUrl(slidesId) {
  return `https://docs.google.com/presentation/d/${slidesId}/embed?start=false&loop=false&delayms=3000`
}
