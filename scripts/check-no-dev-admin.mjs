#!/usr/bin/env node
/**
 * Fails the build if any dev-only admin code made it into the published
 * output (docs/). Runs as the last step of `npm run build`, so the Pages
 * deploy workflow stops before uploading anything.
 *
 * The admin panels (/__admin, /__bios, /__decks) are Vite dev-server
 * middleware (`apply: 'serve'`, under scripts/, never imported by src/), so
 * they shouldn't ever be bundled. This is the backstop in case that changes
 * by accident, e.g. a page importing something from scripts/dev-admin/ or
 * the pitch-deck Worker.
 *
 *   node scripts/check-no-dev-admin.mjs [dir]   (default: docs)
 */
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve(process.argv[2] || 'docs')

// Strings that only appear in the dev panels or the pitch-deck tooling.
const MARKERS = [
  '/__admin',
  '/__bios',
  '/__decks',
  'dev-admin',
  'decks-admin',
  'decks-plugin',
  'Pitch Decks Admin',
  'Studio Bios Admin',
  'kato8-pitch-decks',
  'wrangler',
]

if (!fs.existsSync(dir)) {
  console.error(`check-no-dev-admin: ${dir} doesn't exist; run the build first.`)
  process.exit(1)
}

const hits = []
for (const file of fs.readdirSync(dir, { recursive: true })) {
  const full = path.join(dir, file)
  if (!fs.statSync(full).isFile()) continue
  const text = fs.readFileSync(full, 'latin1')
  for (const m of MARKERS) if (text.includes(m)) hits.push(`${path.relative(process.cwd(), full)}: "${m}"`)
}

if (hits.length) {
  console.error('check-no-dev-admin: dev-only admin code found in the build output:')
  for (const h of hits) console.error('  ' + h)
  console.error('Nothing under scripts/dev-admin/ or workers/ may be imported from src/.')
  process.exit(1)
}
console.log(`check-no-dev-admin: ok (${dir} has no dev-admin code)`)
