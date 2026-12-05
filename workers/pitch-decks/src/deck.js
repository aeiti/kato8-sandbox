/**
 * Helpers shared by the Worker (src/index.js) and the link tools
 * (scripts/kv.mjs, used by the CLI and the /__decks panel).
 *
 * Storage (two KV namespaces, neither in this public repo):
 *
 *   SLIDES  deck:<deckId>                 → manifest (JSON, also the key's metadata)
 *             { id, title, pages, width, height, version, updated, source }
 *           img:<deckId>:<version>:<n>    → slide n as JPEG (n from 1)
 *
 *   DECKS   <code>                         → link (JSON, also the key's metadata)
 *             { deck: <deckId>, note, disabled, created }
 *
 * A new upload of a deck writes its images under a new version, then swaps
 * the manifest, so every link to the deck moves to the new slides at once.
 */

// Link codes are 16 random bytes as base64url (22 chars, 128 bits): far too
// many to guess. The pattern is looser so hand-made codes still work, but
// anything outside it is rejected before touching KV.
export const CODE_RE = /^[A-Za-z0-9_-]{16,64}$/

// Deck ids are slugs made from the title (never shown to investors).
export const DECK_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const MAX_PAGES = 200

export const manifestKey = (deckId) => `deck:${deckId}`
export const imageKey = (deckId, version, n) => `img:${deckId}:${version}:${n}`

export function slugify(title) {
  return (
    String(title ?? '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'deck'
  )
}
