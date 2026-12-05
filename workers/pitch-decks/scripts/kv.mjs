/**
 * Read and write pitch-deck links in the DECKS KV namespace through the
 * Worker's own wrangler (and its login). Used by the CLI (scripts/deck.mjs)
 * and the sandbox's dev-only /__decks panel (scripts/dev-admin/decks-plugin.mjs).
 *
 * Every function takes { local }: true targets `wrangler dev`'s local store
 * (.wrangler/state), false the live namespace.
 */

import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { CODE_RE, editUrl, parseDeck } from '../src/deck.js'

const run = promisify(execFile)

export const WORKER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const LIVE_URL = process.env.DECK_BASE_URL || 'https://kato8-pitch-decks.kato8-investor-contact.workers.dev'
export const LOCAL_URL = 'http://127.0.0.1:8787'
const PLACEHOLDER_ID = 'REPLACE_WITH_NAMESPACE_ID'

// opts.localBase overrides LOCAL_URL, e.g. when the panel is opened from
// another device and 127.0.0.1 would point at that device.
export const baseUrl = ({ local, localBase }) => (local ? localBase || LOCAL_URL : LIVE_URL)
export const linkFor = (code, opts) => `${baseUrl(opts)}/d/${code}`

/** True once wrangler.toml points at a real namespace (i.e. after setup). */
export function liveConfigured() {
  return !readFileSync(join(WORKER_DIR, 'wrangler.toml'), 'utf8').includes(PLACEHOLDER_ID)
}

async function wrangler({ local }, ...args) {
  const bin = join(WORKER_DIR, 'node_modules', '.bin', 'wrangler')
  if (!existsSync(bin)) throw new Error('wrangler isn\'t installed: run `npm install` in workers/pitch-decks.')
  if (!local && !liveConfigured()) {
    throw new Error('The live link store isn\'t set up yet (see workers/pitch-decks/README.md, "Setup").')
  }
  try {
    const { stdout } = await run(bin, [...args, '--binding', 'DECKS', local ? '--local' : '--remote'], {
      cwd: WORKER_DIR,
      maxBuffer: 16 * 1024 * 1024,
    })
    return stdout
  } catch (err) {
    const msg = String(err.stderr || err.message).split('\n').find((l) => /error|✘/i.test(l)) || err.message
    throw new Error(`wrangler: ${msg.trim()}`)
  }
}

function clean(deck) {
  const title = String(deck.title ?? '').trim().slice(0, 200)
  const note = String(deck.note ?? '').trim().slice(0, 300)
  // A stored bare id keeps its kind; a pasted link decides it afresh.
  const parsed = parseDeck(deck.slides, deck.kind)
  if (!title) throw new Error('A title is required (it\'s shown on the page).')
  if (!parsed) throw new Error('That isn\'t a Google Slides or Drive link.')
  const out = { title, slides: parsed.id, kind: parsed.kind, note, disabled: Boolean(deck.disabled), created: deck.created || new Date().toISOString() }
  if (Buffer.byteLength(JSON.stringify(out)) > 1000) throw new Error('Title and note are too long; shorten them.')
  return out
}

async function put(code, deck, opts) {
  const json = JSON.stringify(deck)
  // Metadata (max 1024 bytes) mirrors the value so listing needs one call.
  await wrangler(opts, 'kv', 'key', 'put', code, json, '--metadata', json)
}

function checkCode(code) {
  if (!CODE_RE.test(code ?? '')) throw new Error('Not a link code.')
}

/** All links, newest first: [{ code, url, edit, title, slides, kind, note, disabled, created }]. */
export async function listDecks(opts) {
  const out = await wrangler(opts, 'kv', 'key', 'list')
  const rows = JSON.parse(out.slice(out.indexOf('[')))
  return rows
    .map(({ name, metadata = {} }) => ({ code: name, url: linkFor(name, opts), edit: editUrl(metadata), ...metadata }))
    .sort((a, b) => String(b.created ?? '').localeCompare(String(a.created ?? '')))
}

/** Create a new link. Each call makes a fresh code, even for the same deck. */
export async function addDeck(fields, opts) {
  const deck = clean({ ...fields, disabled: false, created: undefined })
  const code = randomBytes(16).toString('base64url')
  await put(code, deck, opts)
  return { code, url: linkFor(code, opts), edit: editUrl(deck), ...deck }
}

/** Change a link's title, note, deck or on/off state. Keeps its code. */
export async function updateDeck(code, changes, opts) {
  checkCode(code)
  const current = (await listDecks(opts)).find((d) => d.code === code)
  if (!current) throw new Error('No such link.')
  const { code: _c, url: _u, edit: _e, ...rest } = current
  const deck = clean({ ...rest, ...changes, created: current.created })
  await put(code, deck, opts)
  return { code, url: linkFor(code, opts), edit: editUrl(deck), ...deck }
}

export async function removeDeck(code, opts) {
  checkCode(code)
  await wrangler(opts, 'kv', 'key', 'delete', code)
}

/** Resolve a full code or unique prefix (for the CLI). */
export async function findDeck(prefix, opts) {
  if (!prefix) throw new Error('Which link? Pass its code (or the start of it) from `list`.')
  const matches = (await listDecks(opts)).filter((d) => d.code.startsWith(prefix))
  if (matches.length === 0) throw new Error(`No link starts with "${prefix}".`)
  if (matches.length > 1) throw new Error(`"${prefix}" matches ${matches.length} links; use more of the code.`)
  return matches[0]
}
