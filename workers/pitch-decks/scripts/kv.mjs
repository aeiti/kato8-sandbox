/**
 * Read and write decks and links in the Worker's KV namespaces through its
 * own wrangler (and its login). Used by the CLI (scripts/deck.mjs) and the
 * sandbox's dev-only /__decks panel (scripts/dev-admin/decks-plugin.mjs).
 * Storage layout: src/deck.js.
 *
 * Every function takes { local }: true targets `wrangler dev`'s local store
 * (.wrangler/state), false the live namespaces. { localBase } overrides the
 * address printed for local links.
 */

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  CODE_RE,
  DECK_ID_RE,
  MAX_CODE_LENGTH,
  MAX_PAGES,
  MAX_SITE_BYTES,
  MAX_SITE_FILE_BYTES,
  MAX_SITE_FILES,
  NEW_CODE_RE,
  SITE_ENTRY,
  deckKind,
  deckSummary,
  fileKey,
  imageKey,
  isSitePath,
  manifestKey,
  slugify,
} from '../src/deck.js'
import { cleanPass, generatePass } from '../src/gate.js'
import { convertToSlides } from './convert.mjs'

const run = promisify(execFile)

export const WORKER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const LIVE_URL = process.env.DECK_BASE_URL || 'https://kato8-pitch-decks.kato8-investor-contact.workers.dev'
export const LOCAL_URL = 'http://127.0.0.1:8787'
const THUMBS = path.join(WORKER_DIR, '.cache', 'thumbs')

export const baseUrl = ({ local, localBase }) => (local ? localBase || LOCAL_URL : LIVE_URL)
export const linkFor = (code, opts) => `${baseUrl(opts)}/d/${code}`

/** True once wrangler.toml points at real namespaces (i.e. after setup). */
export function liveConfigured() {
  return !fs.readFileSync(path.join(WORKER_DIR, 'wrangler.toml'), 'utf8').includes('REPLACE_WITH_')
}

async function wrangler({ local, binary = false }, binding, ...args) {
  const bin = path.join(WORKER_DIR, 'node_modules', '.bin', 'wrangler')
  if (!fs.existsSync(bin)) throw new Error('wrangler isn\'t installed: run `npm install` in workers/pitch-decks.')
  if (!local && !liveConfigured()) {
    throw new Error('The live store isn\'t set up yet (see workers/pitch-decks/README.md, "Setup").')
  }
  try {
    const { stdout } = await run(bin, [...args, '--binding', binding, local ? '--local' : '--remote'], {
      cwd: WORKER_DIR,
      maxBuffer: 64 * 1024 * 1024,
      timeout: 600_000,
      // Raw bytes (slide images) instead of text.
      ...(binary ? { encoding: 'buffer' } : {}),
    })
    return stdout
  } catch (err) {
    const msg = String(err.stderr || err.message).split('\n').find((l) => /error|✘/i.test(l)) || err.message
    throw new Error(`wrangler: ${msg.trim()}`)
  }
}

/** Value and metadata are the same JSON, so listing needs one call. */
async function putJson(opts, binding, key, value) {
  const json = JSON.stringify(value)
  if (Buffer.byteLength(json) > 1000) throw new Error('Too much text: shorten the title or note.')
  await wrangler(opts, binding, 'kv', 'key', 'put', key, json, '--metadata', json)
}

/**
 * A deck's manifest: the full JSON value (with a site's file list), unlike
 * the summary listDecks reads from metadata. The value goes through a file,
 * since a big site's file list is too long for a command line.
 */
async function putManifest(opts, manifest) {
  const meta = JSON.stringify(deckSummary(manifest))
  if (Buffer.byteLength(meta) > 1000) throw new Error('Too much text: shorten the title.')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kato8-kv-'))
  try {
    const file = path.join(tmp, 'manifest.json')
    fs.writeFileSync(file, JSON.stringify(manifest))
    await wrangler(opts, 'SLIDES', 'kv', 'key', 'put', manifestKey(manifest.id), '--path', file, '--metadata', meta)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

async function readManifest(id, opts) {
  const out = await wrangler(opts, 'SLIDES', 'kv', 'key', 'get', manifestKey(id), '--text')
  const start = out.indexOf('{')
  if (start === -1) return null // wrangler prints "Value not found"
  return JSON.parse(out.slice(start))
}

async function listKeys(opts, binding, prefix) {
  const out = await wrangler(opts, binding, 'kv', 'key', 'list', ...(prefix ? ['--prefix', prefix] : []))
  return JSON.parse(out.slice(out.indexOf('[')))
}

/** Write or delete many keys in as few wrangler calls as possible. */
async function bulk(opts, binding, verb, items, maxBytes = 40 * 1024 * 1024) {
  if (!items.length) return
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kato8-kv-'))
  try {
    let batch = []
    let size = 0
    const flush = async () => {
      if (!batch.length) return
      const file = path.join(tmp, `${verb}.json`)
      fs.writeFileSync(file, JSON.stringify(batch))
      await wrangler(opts, binding, 'kv', 'bulk', verb, file, ...(verb === 'delete' ? ['--force'] : []))
      batch = []
      size = 0
    }
    for (const item of items) {
      const n = typeof item === 'string' ? item.length : item.value.length
      if (size + n > maxBytes) await flush()
      batch.push(item)
      size += n
    }
    await flush()
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

const cleanText = (s, max) => String(s ?? '').trim().slice(0, max)

// ── Decks ────────────────────────────────────────────────────────────────

/**
 * All decks, by title, as summaries (src/deck.js, deckSummary):
 * slides { id, title, kind, pages, width, height, version, updated, source },
 * site { id, title, kind, fileCount, version, updated, source }. Decks from
 * before kinds existed have no `kind` (they're slides).
 */
export async function listDecks(opts) {
  const rows = await listKeys(opts, 'SLIDES', 'deck:')
  return rows.map((r) => r.metadata).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title))
}

/** The full manifest of a deck (see readManifest), or an error. */
async function getDeck(id, opts) {
  if (!DECK_ID_RE.test(id ?? '')) throw new Error('Not a deck id.')
  const deck = await readManifest(id, opts)
  if (!deck) throw new Error(`No deck "${id}".`)
  return deck
}

/**
 * The id and previous manifest for an upload: a new id from the title, or
 * an existing deck (of either kind) getting a new version.
 */
async function resolveTarget({ title, deck: deckId }, opts) {
  if (deckId) {
    if (!DECK_ID_RE.test(deckId)) throw new Error('Not a deck id.')
    const previous = await readManifest(deckId, opts)
    if (!previous) throw new Error(`No deck "${deckId}" to update.`)
    return { id: deckId, previous, title: cleanText(title, 200) || previous.title }
  }
  title = cleanText(title, 200)
  if (!title) throw new Error('A title is required (it\'s shown on the page).')
  const decks = await listDecks(opts)
  const base = slugify(title)
  let id = base
  for (let i = 2; decks.some((d) => d.id === id); i++) id = `${base}-${i}`
  return { id, previous: null, title }
}

/** After a manifest swap: delete the version it replaced (either kind). */
async function removePrevious(previous, opts, onStep) {
  if (!previous) return
  onStep('Removing the previous version…')
  await deleteVersionKeys(previous, opts)
  fs.rmSync(thumbPath(previous), { force: true })
}

/**
 * Convert a deck file to slides and store it. Without `deck`, makes a new
 * deck (id from the title). With `deck`, replaces that deck's slides with
 * a new version: every link to it shows the new slides straight away.
 */
export async function uploadDeck({ file, title, deck: deckId, source }, opts, onStep = () => {}) {
  const target = await resolveTarget({ title, deck: deckId }, opts)
  const { id, previous } = target
  title = target.title

  onStep('Converting slides (PowerPoint may open briefly)…')
  const slides = await convertToSlides(file)
  try {
    if (slides.pages > MAX_PAGES) throw new Error(`That deck has ${slides.pages} slides; the limit is ${MAX_PAGES}.`)
    const version = Date.now().toString(36)

    onStep(`Uploading ${slides.pages} slides…`)
    await bulk(
      opts,
      'SLIDES',
      'put',
      slides.files.map((f, i) => ({ key: imageKey(id, version, i + 1), value: fs.readFileSync(f).toString('base64'), base64: true })),
    )

    const manifest = {
      id,
      title,
      kind: 'slides',
      pages: slides.pages,
      width: slides.width,
      height: slides.height,
      version,
      updated: new Date().toISOString(),
      source: cleanText(source || path.basename(file), 120),
    }
    // The swap: links switch to the new slides here.
    await putManifest(opts, manifest)

    fs.mkdirSync(THUMBS, { recursive: true })
    fs.copyFileSync(slides.files[0], thumbPath(manifest))

    await removePrevious(previous, opts, onStep)
    return deckSummary(manifest)
  } finally {
    slides.cleanup()
  }
}

/** Delete one version's slide images or site files, from its full manifest. */
async function deleteVersionKeys(deck, opts) {
  const keys =
    deckKind(deck) === 'site'
      ? (Array.isArray(deck.files) ? deck.files : []).map((f) => fileKey(deck.id, deck.version, f))
      : Array.from({ length: deck.pages || 0 }, (_, i) => imageKey(deck.id, deck.version, i + 1))
  await bulk(opts, 'SLIDES', 'delete', keys)
}

// ── Website decks ────────────────────────────────────────────────────────

const SITE_THUMBS = ['thumbnail.jpg', 'thumbnail.png', 'og.jpg']

/**
 * Every file of a site folder, as sorted relative paths with their sizes.
 * Skips dotfiles, dot-folders and node_modules; refuses symlinks (they could
 * point outside the folder), paths the Worker wouldn't serve, and anything
 * over the limits in src/deck.js.
 */
export function collectSite(dir) {
  const root = path.resolve(dir)
  if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`Not a folder: ${dir}`)
  const files = []
  let total = 0
  const walk = (rel) => {
    for (const ent of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue
      const p = rel ? `${rel}/${ent.name}` : ent.name
      if (ent.isSymbolicLink()) throw new Error(`${p} is a symlink; copy the real file into the folder instead.`)
      if (ent.isDirectory()) {
        walk(p)
        continue
      }
      if (!ent.isFile()) continue
      if (!isSitePath(p)) {
        throw new Error(`Can't upload "${p}": use only letters, digits, ".", "_", "-" and "/" in file names (no spaces), 200 characters at most.`)
      }
      const size = fs.statSync(path.join(root, p)).size
      if (size > MAX_SITE_FILE_BYTES) throw new Error(`${p} is too large (25 MB limit per file).`)
      total += size
      if (total > MAX_SITE_BYTES) throw new Error('The site is too large (100 MB limit).')
      files.push({ path: p, size })
      if (files.length > MAX_SITE_FILES) throw new Error(`The site has more than ${MAX_SITE_FILES} files.`)
    }
  }
  walk('')
  if (!files.some((f) => f.path === SITE_ENTRY)) throw new Error(`The folder needs an ${SITE_ENTRY} at its top level.`)
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { root, files, total }
}

/**
 * Upload a static website folder as a deck. Without `deck`, makes a new deck
 * (id from the title). With `deck`, replaces that deck (website or slides)
 * with this site as a new version: every link to it switches at once.
 */
export async function uploadSite({ dir, title, deck: deckId, source, kind }, opts, onStep = () => {}) {
  if (kind !== undefined && kind !== 'site' && kind !== 'game') {
    throw new Error(`Unknown kind "${kind}": use site or game.`)
  }
  onStep('Reading the site folder…')
  const site = collectSite(dir)
  const target = await resolveTarget({ title, deck: deckId }, opts)
  const { id, previous } = target
  // A new version of an existing game keeps being a game unless told
  // otherwise: re-uploading a build must not quietly turn it back into a
  // website and drop the game's Content-Security-Policy with it. Anything
  // else — a new deck, or a slides deck being replaced by a folder, which the
  // panel has always allowed — becomes a website, as before.
  kind = kind ?? (deckKind(previous) === 'game' ? 'game' : 'site')
  const version = Date.now().toString(36)

  onStep(`Uploading ${site.files.length} files…`)
  await bulk(
    opts,
    'SLIDES',
    'put',
    site.files.map((f) => ({
      key: fileKey(id, version, f.path),
      value: fs.readFileSync(path.join(site.root, f.path)).toString('base64'),
      base64: true,
    })),
  )

  const home = os.homedir()
  const shown = site.root.startsWith(home + path.sep) ? `~${site.root.slice(home.length)}` : site.root
  const manifest = {
    id,
    title: target.title,
    kind,
    entry: SITE_ENTRY,
    fileCount: site.files.length,
    files: site.files.map((f) => f.path),
    version,
    updated: new Date().toISOString(),
    source: cleanText(source || shown, 120),
  }
  // The swap: links switch to the new site here.
  await putManifest(opts, manifest)

  const thumb = SITE_THUMBS.find((name) => site.files.some((f) => f.path === name))
  if (thumb) {
    fs.mkdirSync(THUMBS, { recursive: true })
    fs.copyFileSync(path.join(site.root, thumb), thumbPath(manifest))
  }

  await removePrevious(previous, opts, onStep)
  return deckSummary(manifest)
}

export async function renameDeck(id, title, opts) {
  const deck = await getDeck(id, opts)
  title = cleanText(title, 200)
  if (!title) throw new Error('A title is required.')
  const updated = { ...deck, title }
  await putManifest(opts, updated)
  return deckSummary(updated)
}

/** Delete a deck, its slides or site files, and every link to it. */
export async function deleteDeck(id, opts) {
  const deck = await getDeck(id, opts)
  const links = (await listLinks(opts)).filter((l) => l.deck === id)
  await bulk(opts, 'DECKS', 'delete', links.map((l) => l.code))
  await wrangler(opts, 'SLIDES', 'kv', 'key', 'delete', manifestKey(id))
  await deleteVersionKeys(deck, opts)
  fs.rmSync(thumbPath(deck), { force: true })
  return { deck: deckSummary(deck), links: links.length }
}

/**
 * Thumbnail saved at upload time, if this machine did the upload: the first
 * slide, or a site's thumbnail.jpg/thumbnail.png/og.jpg (a PNG keeps its
 * bytes; the panel sniffs the type).
 */
export function thumbPath(deck) {
  return path.join(THUMBS, `${deck.id}-${deck.version}.jpg`)
}

/**
 * The deck's thumbnail, fetched from the store when this checkout doesn't
 * have it cached (the deck was uploaded from another checkout or machine):
 * slide 1 of a slides deck, or a site's thumbnail.jpg/thumbnail.png/og.jpg.
 * Cached under the same name afterwards. Null if the deck has none, or the
 * version asked for is no longer current.
 */
export async function ensureThumb({ id, version }, opts) {
  const file = thumbPath({ id, version })
  if (fs.existsSync(file)) return file
  const deck = await readManifest(id, opts)
  if (!deck || deck.version !== version) return null
  let key
  if (deckKind(deck) === 'site') {
    const name = SITE_THUMBS.find((n) => (deck.files || []).includes(n))
    if (!name) return null
    key = fileKey(id, version, name)
  } else {
    key = imageKey(id, version, 1)
  }
  const bytes = await wrangler({ ...opts, binary: true }, 'SLIDES', 'kv', 'key', 'get', key)
  if (!bytes || bytes.length < 4) return null
  fs.mkdirSync(THUMBS, { recursive: true })
  fs.writeFileSync(file, bytes)
  return file
}

// ── Links ────────────────────────────────────────────────────────────────

/**
 * All links, newest first:
 * [{ code, url, deck, note, pass, disabled, created }]. `pass` is the
 * link's passphrase, or undefined for a link that opens without one.
 */
export async function listLinks(opts) {
  const rows = await listKeys(opts, 'DECKS')
  return rows
    .map(({ name, metadata = {} }) => ({ code: name, url: linkFor(name, opts), ...metadata }))
    .sort((a, b) => String(b.created ?? '').localeCompare(String(a.created ?? '')))
}

/**
 * A link's address: a readable name, lowercase, not already taken. Links are
 * meant to be short enough to read out ("slash d slash last dash light"), so
 * the code is checked here rather than quietly slugified.
 */
async function checkNewCode(code, opts) {
  code = String(code ?? '').trim().toLowerCase()
  if (!NEW_CODE_RE.test(code) || code.length > MAX_CODE_LENGTH) {
    throw new Error(`"${code}" won't work as a link name: lowercase letters, digits and single hyphens, ${MAX_CODE_LENGTH} characters at most (like last-light).`)
  }
  if ((await listLinks(opts)).some((l) => l.code === code)) {
    throw new Error(`There's already a link at /d/${code}. Choose another name, or change that link instead of making a second one.`)
  }
  return code
}

/**
 * A new link to a deck, at /d/<code>. The code defaults to the deck's own id,
 * which is what makes the address readable (/d/last-light); pass `code` to
 * choose a different name.
 *
 * Unless `pass` is null the link gets a passphrase, which is the deck's only
 * protection — the address is a name, so anyone can guess it. Pass a string
 * to choose the passphrase instead of generating one.
 */
export async function addLink({ deck, code, note, pass }, opts) {
  await getDeck(deck, opts)
  code = await checkNewCode(code || deck, opts)
  const link = {
    deck,
    note: cleanText(note, 300),
    ...(pass === null ? {} : { pass: pass === undefined ? generatePass() : cleanPass(pass) }),
    disabled: false,
    created: new Date().toISOString(),
  }
  await putJson(opts, 'DECKS', code, link)
  return { code, url: linkFor(code, opts), ...link }
}

/**
 * Change a link's note, passphrase or on/off state. Keeps its code.
 *
 * `pass`: a string sets it, `null` removes it (the link then opens with no
 * passphrase), `''` generates a new one. Browsers already unlocked with the
 * old passphrase are locked out as soon as the change spreads, since the
 * cookie is signed with the passphrase itself (src/gate.js).
 */
export async function updateLink(code, changes, opts) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
  const current = (await listLinks(opts)).find((l) => l.code === code)
  if (!current) throw new Error('No such link.')
  const pass = 'pass' in changes ? nextPass(changes.pass) : current.pass
  const link = {
    deck: current.deck,
    note: 'note' in changes ? cleanText(changes.note, 300) : current.note,
    ...(pass ? { pass } : {}),
    disabled: 'disabled' in changes ? Boolean(changes.disabled) : Boolean(current.disabled),
    created: current.created,
  }
  await putJson(opts, 'DECKS', code, link)
  return { code, url: linkFor(code, opts), ...link }
}

/**
 * Move a link to a different code: same deck, note, passphrase and on/off
 * state, and the old address stops working. For tidying an address, or
 * retiring one that has been passed around more than you'd like — though for
 * that, a new passphrase is usually the fix, since the address was never the
 * secret. The new key is written before the old one is deleted, so there's
 * never a moment with neither. KV is eventually consistent: the old code can
 * keep working for up to a minute in some Cloudflare locations.
 */
export async function renameLink(code, newCode, opts) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
  const current = (await listLinks(opts)).find((l) => l.code === code)
  if (!current) throw new Error('No such link.')
  const next = await checkNewCode(newCode, opts)
  const link = {
    deck: current.deck,
    note: current.note,
    ...(current.pass ? { pass: current.pass } : {}),
    disabled: Boolean(current.disabled),
    created: current.created,
    renamed: new Date().toISOString(),
  }
  await putJson(opts, 'DECKS', next, link)
  await wrangler(opts, 'DECKS', 'kv', 'key', 'delete', code)
  return { code: next, url: linkFor(next, opts), replaced: code, ...link }
}

export async function removeLink(code, opts) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
  await wrangler(opts, 'DECKS', 'kv', 'key', 'delete', code)
}

/** What a `pass` change means: set, generate, or remove. */
function nextPass(value) {
  if (value === null || value === false) return undefined
  if (value === '' || value === true) return generatePass()
  return cleanPass(value)
}

/** Resolve a full code or unique prefix (for the CLI). */
export async function findLink(prefix, opts) {
  if (!prefix) throw new Error('Which link? Pass its code (or the start of it) from `list`.')
  const matches = (await listLinks(opts)).filter((l) => l.code.startsWith(prefix))
  if (matches.length === 0) throw new Error(`No link starts with "${prefix}".`)
  if (matches.length > 1) throw new Error(`"${prefix}" matches ${matches.length} links; use more of the code.`)
  return matches[0]
}
