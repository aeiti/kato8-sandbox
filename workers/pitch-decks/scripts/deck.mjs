#!/usr/bin/env node
/**
 * Manage pitch decks and their links from the terminal. The sandbox's
 * /__decks admin panel does the same things in a browser (both use
 * scripts/kv.mjs).
 *
 *   npm run deck -- upload <file.pptx|.pdf> --title "Last Light"   new deck
 *   npm run deck -- upload <file> --deck last-light                new version
 *   npm run deck -- upload-site <folder> --title "Last Light"      new website deck
 *   npm run deck -- upload-site <folder> --deck last-light         new version as a website
 *   npm run deck -- upload-game <folder> --title "Big Boss demo"   new HTML game preview
 *   npm run deck -- upload-game <folder> --deck big-boss-demo      new version of a game
 *   npm run deck -- decks                                          list decks
 *   npm run deck -- rename <deck-id> --title "…"
 *   npm run deck -- delete-deck <deck-id> --yes                    + its links
 *
 *   npm run deck -- link <deck-id>                   /d/<deck-id>, one per deck
 *   npm run deck -- link <deck-id> --code demo       choose the address
 *   npm run deck -- link <deck-id> --pass "…"        choose the passphrase
 *   npm run deck -- link <deck-id> --no-pass         a public deck (see below)
 *   npm run deck -- list                                           list links
 *   npm run deck -- passphrase <code>           a fresh passphrase
 *   npm run deck -- passphrase <code> --pass "…" | --no-pass
 *   npm run deck -- disable <code>      (link shows "not available"; reversible)
 *   npm run deck -- enable <code>
 *   npm run deck -- remove <code>       (deletes the link for good)
 *   npm run deck -- rename-link <code> <new-code>   (the old address stops)
 *
 * One link per deck, at a readable address (/d/last-light), with one
 * passphrase. The address isn't a secret — anyone can guess it — so the
 * passphrase is the whole of the protection: send it to the investor, and
 * use --no-pass only for a deck you don't mind strangers reading.
 *
 * <code> can be the whole code or a unique prefix (as `list` prints it).
 * Add --local to work against `wrangler dev`'s local store instead of the
 * live one.
 */

import path from 'node:path'
import {
  addLink,
  deleteDeck,
  findLink,
  listDecks,
  listLinks,
  removeLink,
  renameDeck,
  renameLink,
  updateLink,
  uploadDeck,
  uploadSite,
} from './kv.mjs'

const args = process.argv.slice(2)
const opts = { local: takeFlag('--local') }
const yes = takeFlag('--yes')
const noPass = takeFlag('--no-pass')
const title = takeOption('--title')
const note = takeOption('--note')
const deckOpt = takeOption('--deck')
const passOpt = takeOption('--pass')
const codeOpt = takeOption('--code')
const [cmd, arg, arg2] = args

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

const day = (iso) => (iso || '').slice(0, 10) || '?'

/**
 * What --pass / --no-pass asked for: a chosen passphrase, none at all, or
 * (undefined) whatever the command does by default.
 */
function passChoice() {
  if (noPass && passOpt !== undefined) die('Pass either --pass or --no-pass, not both.')
  if (noPass) return null
  return passOpt
}

try {
  switch (cmd) {
    case 'upload': {
      if (!arg) die('Which file? npm run deck -- upload <file.pptx|.pdf> --title "…"')
      const d = await uploadDeck({ file: path.resolve(arg), title, deck: deckOpt }, opts, (s) => console.log(s))
      console.log(`\n${deckOpt ? 'Updated' : 'Added'} "${d.title}" (${d.pages} slides). Deck id: ${d.id}`)
      if (!deckOpt) console.log(`Make its link: npm run deck -- link ${d.id}${opts.local ? ' --local' : ''}`)
      break
    }
    case 'upload-site':
    case 'upload-game': {
      const game = cmd === 'upload-game'
      const what = game ? 'game' : 'site'
      if (!arg) die(`Which folder? npm run deck -- upload-${what} <folder> --title "…"  (or --deck <id>)`)
      // upload-site leaves the kind unset rather than saying 'site', so
      // re-uploading a game's build with the generic command keeps it a game
      // instead of quietly dropping it back to a website.
      const d = await uploadSite(
        { dir: path.resolve(arg), title, deck: deckOpt, kind: game ? 'game' : undefined },
        opts,
        (s) => console.log(s),
      )
      const label = d.kind === 'game' ? 'game' : 'website'
      console.log(`\n${deckOpt ? 'Updated' : 'Added'} "${d.title}" (${label}, ${d.fileCount} files). Deck id: ${d.id}`)
      if (!deckOpt) console.log(`Make its link: npm run deck -- link ${d.id}${opts.local ? ' --local' : ''}`)
      break
    }
    case 'decks': {
      // One at a time: the local store is a SQLite file that doesn't share.
      const decks = await listDecks(opts)
      const links = await listLinks(opts)
      if (decks.length === 0) console.log('No decks yet.')
      for (const d of decks) {
        const n = links.filter((l) => l.deck === d.id)
        const kind = d.kind === 'site' ? `website, ${d.fileCount} files` : `slides, ${d.pages} slides`
        console.log(`${d.id}\n     "${d.title}", ${kind}, updated ${day(d.updated)} from ${d.source}\n     ${n.length} link(s), ${n.filter((l) => !l.disabled).length} on`)
      }
      break
    }
    case 'rename': {
      if (!title) die('Pass --title "…"')
      const d = await renameDeck(arg, title, opts)
      console.log(`Renamed ${d.id} to "${d.title}".`)
      break
    }
    case 'delete-deck': {
      if (!yes) die(`This deletes the deck "${arg}", its slides, and every link to it, for good. Add --yes to confirm.`)
      const { deck, links } = await deleteDeck(arg, opts)
      console.log(`Deleted "${deck.title}" and ${links} link(s).`)
      break
    }
    case 'link': {
      const l = await addLink({ deck: arg, code: codeOpt, note, pass: passChoice() }, opts)
      console.log(l.url)
      if (l.pass) console.log(`Passphrase: ${l.pass}   (this is what keeps the deck private)`)
      else console.log('No passphrase: this address is guessable, so the deck is effectively public.')
      break
    }
    case 'passphrase': {
      const l = await findLink(arg, opts)
      const choice = passChoice()
      const next = await updateLink(l.code, { pass: choice === undefined ? '' : choice }, opts)
      const who = l.note ? ` for ${l.note}` : ''
      if (next.pass) console.log(`New passphrase${who}: ${next.pass}`)
      else console.log(`Removed the passphrase${who}: anyone with the link can now open the deck.`)
      console.log('This takes about a minute to reach every Cloudflare location, and signs out anyone already reading.')
      break
    }
    case 'list': {
      const links = await listLinks(opts)
      const decks = await listDecks(opts)
      const titles = Object.fromEntries(decks.map((d) => [d.id, d.title]))
      if (links.length === 0) console.log('No links yet.')
      for (const l of links) {
        const deck = titles[l.deck] ? `"${titles[l.deck]}"` : `${l.deck} (deck deleted)`
        const pass = l.pass ? `passphrase ${l.pass}` : 'NO PASSPHRASE — effectively public'
        console.log(`${l.disabled ? 'OFF' : 'on '}  ${deck}${l.note ? `  for ${l.note}` : ''}\n     ${l.url}\n     ${pass}, created ${day(l.created)}`)
      }
      break
    }
    case 'disable':
    case 'enable': {
      const l = await findLink(arg, opts)
      await updateLink(l.code, { disabled: cmd === 'disable' }, opts)
      console.log(`${cmd === 'disable' ? 'Disabled' : 'Enabled'} the link${l.note ? ` for ${l.note}` : ''}.`)
      console.log('This takes about a minute to reach every Cloudflare location; a deck someone already has open stays open until they reload.')
      break
    }
    case 'remove': {
      const l = await findLink(arg, opts)
      await removeLink(l.code, opts)
      console.log(`Removed the link${l.note ? ` for ${l.note}` : ''}.`)
      console.log('It stops opening within about a minute everywhere.')
      break
    }
    case 'rename-link': {
      if (!arg2) die('Usage: npm run deck -- rename-link <code> <new-code>')
      const l = await findLink(arg, opts)
      const next = await renameLink(l.code, arg2, opts)
      console.log(`Moved ${l.code} to ${next.url}`)
      if (next.pass) console.log(`Passphrase (unchanged): ${next.pass}`)
      console.log('The old address stops working within about a minute everywhere.')
      break
    }
    default:
      die('Usage: npm run deck -- upload|upload-site|upload-game|decks|rename|delete-deck|link|list|passphrase|disable|enable|remove|rename-link …  [--local]\nSee the top of scripts/deck.mjs.')
  }
} catch (err) {
  die(err.message)
}
