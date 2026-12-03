#!/usr/bin/env node
/**
 * Manage pitch-deck links in the DECKS KV namespace.
 *
 *   npm run deck -- add <slides-url-or-id> --title "Seed deck" [--note "for Jane at Acme"]
 *   npm run deck -- list
 *   npm run deck -- disable <code>     (link shows "not available"; reversible)
 *   npm run deck -- enable <code>
 *   npm run deck -- remove <code>      (deletes the entry for good)
 *
 * <code> can be the whole code or a unique prefix (as `list` prints it).
 * Add --local to work against `wrangler dev`'s local store instead of the
 * live namespace.
 *
 * Every `add` makes a new link, even for a deck that already has one, so you
 * can give each investor their own link and switch it off on its own.
 */

import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { parseSlidesId } from '../src/deck.js'

const LIVE_URL = process.env.DECK_BASE_URL || 'https://kato8-pitch-decks.kato8-investor-contact.workers.dev'
const LOCAL_URL = 'http://127.0.0.1:8787'
const WORKER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const local = takeFlag('--local')
const title = takeOption('--title')
const note = takeOption('--note')
const [cmd, arg] = args
const where = local ? '--local' : '--remote'
const base = local ? LOCAL_URL : LIVE_URL

function takeFlag(name) {
  const i = args.indexOf(name)
  if (i === -1) return false
  args.splice(i, 1)
  return true
}

function takeOption(name) {
  const i = args.indexOf(name)
  if (i === -1) return undefined
  const [, value] = args.splice(i, 2)
  if (value === undefined) die(`${name} needs a value`)
  return value
}

function die(msg) {
  console.error(msg)
  process.exit(1)
}

function wrangler(...a) {
  return execFileSync('npx', ['wrangler', ...a, '--binding', 'DECKS', where], {
    cwd: WORKER_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

function put(code, deck) {
  const json = JSON.stringify(deck)
  // Metadata (max 1024 bytes) mirrors the value so `list` needs one call.
  if (Buffer.byteLength(json) > 1000) die('Title and note are too long; shorten them.')
  wrangler('kv', 'key', 'put', code, json, '--metadata', json)
}

function listAll() {
  const out = wrangler('kv', 'key', 'list')
  return JSON.parse(out.slice(out.indexOf('[')))
}

function find(codeOrPrefix) {
  if (!codeOrPrefix) die('Which link? Pass its code (or the start of it) from `list`.')
  const matches = listAll().filter((k) => k.name.startsWith(codeOrPrefix))
  if (matches.length === 0) die(`No link starts with "${codeOrPrefix}".`)
  if (matches.length > 1) die(`"${codeOrPrefix}" matches ${matches.length} links; use more of the code.`)
  return matches[0]
}

switch (cmd) {
  case 'add': {
    const slides = parseSlidesId(arg)
    if (!slides) die('Pass a Google Slides link (or its file id).')
    if (!title) die('Pass --title "…" (shown on the page).')
    const code = randomBytes(16).toString('base64url')
    put(code, { title, slides, note: note ?? '', disabled: false, created: new Date().toISOString() })
    console.log(`${base}/d/${code}`)
    console.log('\nCheck the deck is shared as "Anyone with the link: Viewer", or it won\'t load.')
    break
  }
  case 'list': {
    const rows = listAll()
    if (rows.length === 0) console.log('No links yet.')
    for (const { name, metadata: d = {} } of rows) {
      const state = d.disabled ? 'OFF' : 'on '
      console.log(`${state}  ${d.title}${d.note ? `  (${d.note})` : ''}\n     ${base}/d/${name}\n     created ${d.created?.slice(0, 10) ?? '?'}`)
    }
    break
  }
  case 'disable':
  case 'enable': {
    const { name, metadata } = find(arg)
    put(name, { ...metadata, disabled: cmd === 'disable' })
    console.log(`${cmd === 'disable' ? 'Disabled' : 'Enabled'}: ${metadata.title}${metadata.note ? ` (${metadata.note})` : ''}`)
    console.log('Changes can take up to a minute to reach every Cloudflare location.')
    break
  }
  case 'remove': {
    const { name, metadata } = find(arg)
    wrangler('kv', 'key', 'delete', name)
    console.log(`Removed: ${metadata.title}${metadata.note ? ` (${metadata.note})` : ''}`)
    break
  }
  default:
    die('Usage: npm run deck -- add <slides-url> --title "…" [--note "…"] | list | disable <code> | enable <code> | remove <code>  [--local]')
}
