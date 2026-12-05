/**
 * Turn a deck file into slide images, on this Mac:
 *
 *   .pptx / .ppt  → PDF via Microsoft PowerPoint (AppleScript), for the most
 *                   faithful rendering of fonts and layouts
 *   .pdf          → used as is
 *   PDF           → one JPEG per page via scripts/pdf-to-slides.swift
 *                   (macOS PDFKit; no installs)
 *
 * PowerPoint is sandboxed, so the file is copied into its container's tmp
 * folder first and the PDF is written there too. It opens in the background
 * and is quit again afterwards if it wasn't already running.
 */

import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const PPT_APP = 'Microsoft PowerPoint'
const PPT_TMP = path.join(os.homedir(), 'Library/Containers/com.microsoft.Powerpoint/Data/tmp/kato8-decks')

export const ACCEPTED = ['.pptx', '.ppt', '.pdf']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const osa = async (script) => (await run('osascript', ['-e', script], { timeout: 120_000 })).stdout.trim()

// One conversion at a time: PowerPoint automation doesn't like company.
let queue = Promise.resolve()
export function convertToSlides(file, options) {
  const job = queue.then(() => convert(file, options))
  queue = job.catch(() => {})
  return job
}

/**
 * @returns {{ dir, pages, width, height, files: string[], cleanup(): void }}
 *   files are the JPEG paths in slide order.
 */
async function convert(file, { width = 1920, quality = 0.85 } = {}) {
  const ext = path.extname(file).toLowerCase()
  if (!ACCEPTED.includes(ext)) throw new Error(`Unsupported file type "${ext}". Use ${ACCEPTED.join(', ')}.`)
  if (!fs.existsSync(file)) throw new Error(`File not found: ${file}`)

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kato8-deck-'))
  const cleanup = () => fs.rmSync(work, { recursive: true, force: true })
  try {
    const pdf = ext === '.pdf' ? file : await powerpointToPdf(file, work)
    const outDir = path.join(work, 'slides')
    const { stdout } = await run('swift', [path.join(HERE, 'pdf-to-slides.swift'), pdf, outDir, String(width), String(quality)], {
      timeout: 600_000,
      maxBuffer: 1024 * 1024,
    })
    const info = JSON.parse(stdout.trim().split('\n').pop())
    const files = Array.from({ length: info.pages }, (_, i) => path.join(outDir, `${i + 1}.jpg`))
    for (const f of files) if (!fs.existsSync(f)) throw new Error(`Slide image missing: ${path.basename(f)}`)
    return { dir: outDir, ...info, files, cleanup }
  } catch (err) {
    cleanup()
    throw err
  }
}

async function powerpointToPdf(file, work) {
  if (!fs.existsSync('/Applications/Microsoft PowerPoint.app')) {
    throw new Error('Microsoft PowerPoint is needed to convert .pptx files. Export the deck to PDF and upload that instead.')
  }
  const id = randomBytes(6).toString('hex')
  const dir = path.join(PPT_TMP, id)
  fs.mkdirSync(dir, { recursive: true })
  const name = `kato8-${id}${path.extname(file).toLowerCase()}`
  const input = path.join(dir, name)
  const output = path.join(dir, `kato8-${id}.pdf`)
  fs.copyFileSync(file, input)

  const wasRunning = (await osa(`application "${PPT_APP}" is running`)) === 'true'
  try {
    // `open` rather than AppleScript's own open, which fails on sandboxed paths.
    await run('open', ['-g', '-a', PPT_APP, input])
    let opened = false
    for (let i = 0; i < 120 && !opened; i++) {
      await sleep(500)
      opened = (await osa(`tell application "${PPT_APP}" to (name of every presentation) contains "${name}"`).catch(() => 'false')) === 'true'
    }
    if (!opened) throw new Error('PowerPoint didn\'t open the deck within a minute. Is it showing a dialog?')

    // PowerPoint wants an HFS path ("Macintosh HD:Users:…") here.
    await osa(`set outHFS to (POSIX file "${output}") as string
tell application "${PPT_APP}" to save presentation "${name}" in outHFS as save as PDF`)

    // The save can return before the file is fully written: wait for its
    // size to settle.
    let last = -1
    for (let i = 0; i < 240; i++) {
      await sleep(500)
      const size = fs.existsSync(output) ? fs.statSync(output).size : -1
      if (size > 0 && size === last) break
      last = size
    }
    if (!fs.existsSync(output)) throw new Error('PowerPoint didn\'t produce a PDF.')
    const pdf = path.join(work, 'deck.pdf')
    fs.copyFileSync(output, pdf)
    return pdf
  } finally {
    await osa(`tell application "${PPT_APP}"
  if (name of every presentation) contains "${name}" then close presentation "${name}" saving no
end tell`).catch(() => {})
    if (!wasRunning) {
      await osa(`tell application "${PPT_APP}"
  if (count of presentations) is 0 then quit
end tell`).catch(() => {})
    }
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
