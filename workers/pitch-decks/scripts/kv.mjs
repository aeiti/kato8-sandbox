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
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { CODE_RE, DECK_ID_RE, MAX_PAGES, imageKey, manifestKey, slugify } from '../src/deck.js'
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

async function wrangler({ local }, binding, ...args) {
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

/** All decks, by title: [{ id, title, pages, width, height, version, updated, source }]. */
export async function listDecks(opts) {
  const rows = await listKeys(opts, 'SLIDES', 'deck:')
  return rows.map((r) => r.metadata).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title))
}

async function getDeck(id, opts) {
  if (!DECK_ID_RE.test(id ?? '')) throw new Error('Not a deck id.')
  const deck = (await listDecks(opts)).find((d) => d.id === id)
  if (!deck) throw new Error(`No deck "${id}".`)
  return deck
}

/**
 * Convert a deck file to slides and store it. Without `deck`, makes a new
 * deck (id from the title). With `deck`, replaces that deck's slides with
 * a new version: every link to it shows the new slides straight away.
 */
export async function uploadDeck({ file, title, deck: deckId, source }, opts, onStep = () => {}) {
  const decks = await listDecks(opts)
  let previous = null
  let id
  if (deckId) {
    previous = decks.find((d) => d.id === deckId)
    if (!previous) throw new Error(`No deck "${deckId}" to update.`)
    id = deckId
    title = cleanText(title, 200) || previous.title
  } else {
    title = cleanText(title, 200)
    if (!title) throw new Error('A title is required (it\'s shown on the page).')
    const base = slugify(title)
    id = base
    for (let i = 2; decks.some((d) => d.id === id); i++) id = `${base}-${i}`
  }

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
      pages: slides.pages,
      width: slides.width,
      height: slides.height,
      version,
      updated: new Date().toISOString(),
      source: cleanText(source || path.basename(file), 120),
    }
    // The swap: links switch to the new slides here.
    await putJson(opts, 'SLIDES', manifestKey(id), manifest)

    fs.mkdirSync(THUMBS, { recursive: true })
    fs.copyFileSync(slides.files[0], thumbPath(manifest))

    if (previous) {
      onStep('Removing the previous version…')
      await deleteImages(previous, opts)
      fs.rmSync(thumbPath(previous), { force: true })
    }
    return manifest
  } finally {
    slides.cleanup()
  }
}

async function deleteImages(deck, opts) {
  const keys = Array.from({ length: deck.pages }, (_, i) => imageKey(deck.id, deck.version, i + 1))
  await bulk(opts, 'SLIDES', 'delete', keys)
}

export async function renameDeck(id, title, opts) {
  const deck = await getDeck(id, opts)
  title = cleanText(title, 200)
  if (!title) throw new Error('A title is required.')
  const updated = { ...deck, title }
  await putJson(opts, 'SLIDES', manifestKey(id), updated)
  return updated
}

/** Delete a deck, its slides, and every link to it. */
export async function deleteDeck(id, opts) {
  const deck = await getDeck(id, opts)
  const links = (await listLinks(opts)).filter((l) => l.deck === id)
  await bulk(opts, 'DECKS', 'delete', links.map((l) => l.code))
  await wrangler(opts, 'SLIDES', 'kv', 'key', 'delete', manifestKey(id))
  await deleteImages(deck, opts)
  fs.rmSync(thumbPath(deck), { force: true })
  return { deck, links: links.length }
}

/** First-slide thumbnail saved at upload time, if this machine did the upload. */
export function thumbPath(deck) {
  return path.join(THUMBS, `${deck.id}-${deck.version}.jpg`)
}

// ── Links ────────────────────────────────────────────────────────────────

/** All links, newest first: [{ code, url, deck, note, disabled, created }]. */
export async function listLinks(opts) {
  const rows = await listKeys(opts, 'DECKS')
  return rows
    .map(({ name, metadata = {} }) => ({ code: name, url: linkFor(name, opts), ...metadata }))
    .sort((a, b) => String(b.created ?? '').localeCompare(String(a.created ?? '')))
}

/** A new link to a deck. Each call makes a fresh code. */
export async function addLink({ deck, note }, opts) {
  await getDeck(deck, opts)
  const code = randomBytes(16).toString('base64url')
  const link = { deck, note: cleanText(note, 300), disabled: false, created: new Date().toISOString() }
  await putJson(opts, 'DECKS', code, link)
  return { code, url: linkFor(code, opts), ...link }
}

/** Change a link's note or on/off state. Keeps its code. */
export async function updateLink(code, changes, opts) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
  const current = (await listLinks(opts)).find((l) => l.code === code)
  if (!current) throw new Error('No such link.')
  const link = {
    deck: current.deck,
    note: 'note' in changes ? cleanText(changes.note, 300) : current.note,
    disabled: 'disabled' in changes ? Boolean(changes.disabled) : Boolean(current.disabled),
    created: current.created,
  }
  await putJson(opts, 'DECKS', code, link)
  return { code, url: linkFor(code, opts), ...link }
}

export async function removeLink(code, opts) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
  await wrangler(opts, 'DECKS', 'kv', 'key', 'delete', code)
}

/** Resolve a full code or unique prefix (for the CLI). */
export async function findLink(prefix, opts) {
  if (!prefix) throw new Error('Which link? Pass its code (or the start of it) from `list`.')
  const matches = (await listLinks(opts)).filter((l) => l.code.startsWith(prefix))
  if (matches.length === 0) throw new Error(`No link starts with "${prefix}".`)
  if (matches.length > 1) throw new Error(`"${prefix}" matches ${matches.length} links; use more of the code.`)
  return matches[0]
}
