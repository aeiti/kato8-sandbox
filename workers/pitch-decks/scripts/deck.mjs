#!/usr/bin/env node
/**
 * Manage pitch-deck links from the terminal. The sandbox's /__decks admin
 * panel does the same things in a browser (both use scripts/kv.mjs).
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

import { addDeck, findDeck, listDecks, removeDeck, updateDeck } from './kv.mjs'

const args = process.argv.slice(2)
const opts = { local: takeFlag('--local') }
const title = takeOption('--title')
const note = takeOption('--note')
const [cmd, arg] = args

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

const label = (d) => `${d.title}${d.note ? ` (${d.note})` : ''}`

try {
  switch (cmd) {
    case 'add': {
      const d = await addDeck({ slides: arg, title, note }, opts)
      console.log(d.url)
      console.log('\nCheck the deck is shared as "Anyone with the link: Viewer", or it won\'t load.')
      break
    }
    case 'list': {
      const rows = await listDecks(opts)
      if (rows.length === 0) console.log('No links yet.')
      for (const d of rows) {
        console.log(`${d.disabled ? 'OFF' : 'on '}  ${label(d)}\n     ${d.url}\n     created ${d.created?.slice(0, 10) ?? '?'}`)
      }
      break
    }
    case 'disable':
    case 'enable': {
      const d = await findDeck(arg, opts)
      await updateDeck(d.code, { disabled: cmd === 'disable' }, opts)
      console.log(`${cmd === 'disable' ? 'Disabled' : 'Enabled'}: ${label(d)}`)
      console.log('Changes can take up to a minute to reach every Cloudflare location.')
      break
    }
    case 'remove': {
      const d = await findDeck(arg, opts)
      await removeDeck(d.code, opts)
      console.log(`Removed: ${label(d)}`)
      break
    }
    default:
      die('Usage: npm run deck -- add <slides-url> --title "…" [--note "…"] | list | disable <code> | enable <code> | remove <code>  [--local]')
  }
} catch (err) {
  die(err.message)
}
