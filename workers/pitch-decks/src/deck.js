/**
 * Helpers shared by the Worker (src/index.js) and the link tools
 * (scripts/kv.mjs, used by the CLI and the /__decks panel).
 *
 * Storage (two KV namespaces, neither in this public repo):
 *
 *   SLIDES  deck:<deckId>                     → manifest (JSON value; summary as metadata)
 *             slides: { id, title, kind: 'slides', pages, width, height, version, updated, source }
 *             site:   { id, title, kind: 'site', entry: 'index.html', fileCount,
 *                       files: [sorted relative paths], version, updated, source }
 *             game:   as site, kind: 'game' — an HTML game preview. Same
 *                       storage and the same passphrase gate; it differs only
 *                       in the Content-Security-Policy the Worker serves it
 *                       under (src/index.js GAME_CSP), because a game engine
 *                       needs to compile WebAssembly and start workers.
 *           img:<deckId>:<version>:<n>        → slide n as JPEG (n from 1), slides decks
 *           file:<deckId>:<version>:<path>    → one file of a website deck (raw bytes)
 *
 *   DECKS   <code>                             → link (JSON, also the key's metadata)
 *             { deck: <deckId>, note, pass, disabled, created }
 *             `pass` is the link's passphrase (src/gate.js), absent on a link
 *             that opens without one — which, since the code is a readable
 *             name, leaves the deck open to anyone who guesses it.
 *
 * A missing `kind` means 'slides' (decks uploaded before website decks
 * existed). KV metadata is capped at 1024 bytes, too small for a site's file
 * list, so the key's VALUE holds the full manifest (what the Worker reads)
 * and its METADATA only a summary (deckSummary; what listing reads). Older
 * slides decks have the full manifest in both, which is also a valid summary.
 *
 * A new upload of a deck writes its images or files under a new version,
 * then swaps the manifest, so every link to the deck moves to the new
 * version at once; the old version's keys are deleted afterwards.
 */

// A link's code is the deck's address in /d/<code>: a readable name, usually
// the deck's own id (/d/last-light). It isn't a secret — the passphrase
// (src/gate.js) is what keeps a deck private, so the address can be short
// enough to read out over a call. The Worker's pattern stays loose enough for
// the long random codes earlier links used, so those keep working; anything
// outside it is rejected before touching KV.
export const CODE_RE = /^[A-Za-z0-9_-]{3,64}$/

// A code chosen now has to be a plain lowercase slug, so links read as
// deliberate: /d/last-light, not /d/Last_Light-2.
export const NEW_CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const MAX_CODE_LENGTH = 40

// Deck ids are slugs made from the title (never shown to investors).
export const DECK_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const MAX_PAGES = 200

// Website decks: limits checked at upload time.
export const MAX_SITE_FILES = 2000
export const MAX_SITE_FILE_BYTES = 25 * 1024 * 1024 // KV's per-value limit
export const MAX_SITE_BYTES = 100 * 1024 * 1024
export const SITE_ENTRY = 'index.html'

export const manifestKey = (deckId) => `deck:${deckId}`
export const imageKey = (deckId, version, n) => `img:${deckId}:${version}:${n}`
export const fileKey = (deckId, version, filePath) => `file:${deckId}:${version}:${filePath}`

/** 'site' or 'slides' (the default, for decks from before kinds existed). */
export const deckKind = (deck) =>
  deck && (deck.kind === 'site' || deck.kind === 'game') ? deck.kind : 'slides'

/** Is this deck a folder of files (a website or a game) rather than slides? */
export const isFileDeck = (deck) => deckKind(deck) !== 'slides'

const SITE_PATH_RE = /^[A-Za-z0-9._/-]{1,200}$/

/**
 * A website file's path relative to the site's folder, as stored and as it
 * appears in /d/<code>/<path>. Plain characters only, no leading slash, no
 * empty, `.` or `..` segments. The Worker checks this before touching KV;
 * the upload refuses any file whose path fails it.
 */
export function isSitePath(p) {
  if (typeof p !== 'string' || !SITE_PATH_RE.test(p)) return false
  return p.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..')
}

const CONTENT_TYPES = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp4: 'video/mp4',
  webm: 'video/webm',

  // Game builds. wasm matters most: a browser refuses
  // WebAssembly.instantiateStreaming outright unless the type is exactly
  // application/wasm, so without this line a game would not start at all.
  wasm: 'application/wasm',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  ktx2: 'image/ktx2',
  // Engine payloads with no registered type of their own — Unity's .data and
  // .unityweb, Godot's .pck, and the generic .bin and .mem. These are fetched
  // by the engine's own loader, which doesn't inspect the type, so
  // application/octet-stream is right rather than merely a fallback.
  data: 'application/octet-stream',
  unityweb: 'application/octet-stream',
  pck: 'application/octet-stream',
  bin: 'application/octet-stream',
  mem: 'application/octet-stream',
}

// Not handled here: .br and .gz. A Brotli- or gzip-precompressed build needs a
// Content-Encoding header, not a Content-Type, and the uploader would have to
// record the encoding alongside the file. Export the game uncompressed, or say
// so and this grows a column.

/** Content-Type for a website file, by extension. */
export function contentType(filePath) {
  const ext = String(filePath).split('/').pop().split('.').slice(1).pop()
  return CONTENT_TYPES[(ext || '').toLowerCase()] || 'application/octet-stream'
}

/** What goes in the manifest key's metadata: small enough for KV's 1024 bytes. */
export function deckSummary(manifest) {
  const kind = deckKind(manifest)
  const { id, title, version, updated, source } = manifest
  return kind === 'slides'
    ? { id, title, kind, pages: manifest.pages, width: manifest.width, height: manifest.height, version, updated, source }
    : { id, title, kind, fileCount: manifest.fileCount, version, updated, source }
}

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
