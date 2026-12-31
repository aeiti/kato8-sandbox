# Pitch-deck Worker

Passphrase-protected links for sharing pitch decks with investors. Each link
looks like `https://<worker-url>/d/last-light` — short enough to read out over
a call — and asks for the deck's passphrase before opening a Kato.8-branded
slide viewer: arrow keys, swipe, clicking either side of the slide, and full
screen. There's no download button.

**One link and one passphrase per deck.** The address is a name, not a secret;
the passphrase is what keeps the deck private. Send the address to whoever
needs it, and the passphrase along with it.

A deck is one of two kinds. **Slides** decks start as PowerPoint (`.pptx`,
`.ppt`) or PDF files on this Mac. Uploading
one converts it to slide images (1920 px wide JPEGs) and stores them in
Cloudflare. Upload a new version later and every link to that deck shows the
new slides straight away, while each investor keeps the same link.
**Website** decks are a hand-built static site, served as is behind the same
kind of link (see [Website decks](#website-decks)).

**Why a Worker and not a page on the site:** this repo and external-site are
both public on GitHub, so anything committed to either can be found by reading
the code. Here the decks and links live in two Cloudflare KV namespaces
(`SLIDES` and `DECKS`; layout in `src/deck.js`), and the repo only holds the
code that reads them.

How a deck stays private:

- **The passphrase is the whole of it** (see [Passphrases](#passphrases)).
  The address is meant to be guessable, so a deck with no passphrase is a
  public deck. The panel marks those in orange, and `list` prints
  "NO PASSPHRASE".
- Until it's entered, the link shows only the form, and the deck's own files
  (slides, a site's CSS and scripts) 404 like any unknown path — so a deck
  can't be collected a piece at a time.
- The form names neither the deck's title nor the note behind it. A guessed
  address that happens to exist does show a form rather than the "not
  available" page, so guessing can reveal that *something* lives at that
  name — only that.
- Nothing links to the decks, `robots.txt` disallows everything, and every
  response is marked `noindex`.
- **Switching a link off takes about a minute:** Cloudflare caches each link
  for 60 seconds (KV's minimum), so it keeps opening until then. The panel
  shows "Off in 45s" while it spreads; deleting and renaming behave the same.
  Someone who already has the deck open keeps reading until they reload, and
  their browser may keep slides or site files for up to five minutes.
- A switched-off link, a deleted deck and an address that never existed all
  show the same "not available" page.
- Whoever is reading can still screenshot a slide, and a website deck's code
  is in their browser like any other site's.

**Why one passphrase per deck rather than one per person:** one deck's
passphrase is one thing to send, say over the phone and change — and changing
it is a single action that shuts everyone out at once. The cost is that you
can't shut out one viewer, and analytics counts a deck rather than a person.
If that ever matters, make a second link to the same deck under another name
(`--code`) with its own passphrase; everything below works per link.

## Passphrases

A generated passphrase is eight letters — `KTBWNRSD` — with no I, L, O or U,
so none of it is ambiguous read down a phone or copied off a note. One word to
say, no digits to spell out, no dashes to get wrong. Type it in any case, and
spaces or dashes between the letters make no difference.

**Or set words of your own.** In the panel, a link's ⋯ menu has
**Type a passphrase…**, which turns the Passphrase cell into a field — type
`Big Boss, seed round` and it's that. From the terminal it's `--pass "…"`, on
`link` or on `passphrase`. A chosen passphrase is matched **exactly**, apart
from spaces at either end, since its capitals, spacing and punctuation may be
deliberate; only the generated shape is matched loosely.

Eight letters is about 35 bits, less than the twelve-character
`XXXX-XXXX-XXXX` codes generated before (those still work, and are still
matched loosely). That's the trade for saying them aloud, and it holds where
it matters: ten guesses a link, then one every 30 seconds, puts a run through
every possibility tens of thousands of years away. It's weaker in one narrow
case — someone already holding a valid cookie could grind the passphrase out
of it offline — but they were given the passphrase to get that cookie. If a
deck ever warrants more, type in a longer one of your own.

- **Entering it** sets a cookie for that one link, good for 12 hours. The
  cookie is signed with the passphrase itself, so there's no secret to deploy
  and nothing to rotate.
- **Changing a passphrase** therefore locks out everyone who used the old one,
  mid-read, as soon as the change spreads (about a minute) — without changing
  the link's address, so you only have to send the new passphrase. This is the
  fix when a deck has been passed around further than you meant; changing the
  address is not, since the address was never the secret.
- **Where to see it:** the panel's Links tab shows every passphrase (click one
  to copy it), and `npm run deck -- list` prints them. They're stored as typed,
  so one can always be read back and sent again.
- Unlocking is logged next to views (`unlocked` / `refused`), with the link's
  note, in the Cloudflare dashboard's Worker logs.
- **The passphrase is the one thing worth guarding.** Anyone who has it can
  open the deck, and anyone who doesn't can't, whatever the address.

## Admin panel

The easiest way to manage everything: run `npm run dev` in the sandbox root
and open <http://localhost:5173/__decks> (also linked from `/__admin` and
`/__bios`). There you can upload a deck, upload a new version, rename or
delete it, and make, copy, switch off, annotate and delete its link, and copy,
change or remove its passphrase.

**+ New link** fills the address in from the deck you choose — `last-light`
gets `/d/last-light` — and you can type another name over it. Next to it,
leave the passphrase box blank for a generated code or type your own; untick
**Passphrase** only for a deck you don't mind strangers reading. **Change the address…** in a link's ⋯ menu moves it to
another name, keeping the deck, note and passphrase; the old address stops
working within a minute.

Each deck's preview is its first slide, or a website's top-level
`thumbnail.jpg` (or `thumbnail.png`, `og.jpg`); without one it shows "No
preview". Previews are fetched from the store once and cached in
`.cache/thumbs/`, so decks uploaded from another checkout show them too.
Right after an upload the store can lag for up to a minute: if a preview is
missing, press Refresh.

There's no Push: changes go straight to Cloudflare. The **Live / Local**
switch picks the real store or `wrangler dev`'s local one for testing. The
panel is dev-only (`scripts/dev-admin/decks-plugin.mjs`) and never part of a
built site; `npm run build` fails if it ever is.

The terminal commands below do the same things.

## Converting decks

`scripts/convert.mjs` does it, on this Mac:

- **PowerPoint files** are exported to PDF by Microsoft PowerPoint, which
  renders fonts and layouts most faithfully. It opens in the background and
  quits afterwards if it wasn't already running. The first time, macOS asks
  whether the terminal (or the dev server) may control PowerPoint: allow it.
- **PDFs** are used as is.
- Each PDF page becomes a JPEG via `scripts/pdf-to-slides.swift`, using
  macOS's built-in PDFKit. Nothing to install beyond Xcode's command-line
  tools (`swift`).

Animations, transitions, videos and speaker notes don't carry over: each
slide appears as its final state.

## Website decks

A website deck is a folder holding a static site, uploaded file by file into
KV and served at `/d/<code>/`. The sites live in the private
`kato8-decks` repo, one folder per deck (`~/GitHub/kato8-decks/<deck-id>/`),
never in this public one.

```text
last-light/
  index.html         required, at the top level: what the link opens
  style.css
  script.js
  assets/hero.webp
  fonts/ReemKufi-600.woff2   optional: self-hosted fonts
  thumbnail.jpg      optional: the panel's preview (or thumbnail.png, og.jpg)
```

- **Use relative URLs** everywhere: `style.css`, `assets/hero.webp`,
  `../index.html` from a subfolder. A link without the trailing slash
  redirects to `/d/<code>/` so they resolve. Root-relative (`/style.css`)
  and absolute URLs to other sites won't work.
- **File names:** letters, digits, `.`, `_`, `-` and `/` only (no spaces),
  200 characters at most per path. Dotfiles, dot-folders and `node_modules`
  are skipped; symlinks are refused.
- **Limits:** 25 MB per file, 100 MB and 2,000 files per site.
- **Only uploaded files are served.** Anything else under the link, and
  every file once the link is switched off, gets the same "not available"
  page. Pages are never cached; other files for up to five minutes.
- **Content Security Policy:** pages may load only their own files, plus
  Google Fonts. In practice:
  - scripts must be separate `.js` files (`<script src="script.js">`); inline
    `<script>` blocks and `onclick="…"` attributes are blocked;
  - styles may be files, `<style>` blocks or `style="…"` attributes;
  - fonts from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`)
    or self-hosted in the folder; no other font or CDN hosts;
  - images and video from the folder (images also as `data:` URLs); no
    iframes, embeds or form submissions; `fetch` only to the site's own
    files.
- Only a visit to the site's entry page is logged as a view, with the same
  log line as slides decks.

Upload from the panel (**Upload folder deck**, with the folder's path and
**What's in it** set to Website, or **Upload website version** on any deck)
or the terminal (below). A new
version replaces the deck, of either kind, for every link at once. The
panel only accepts folders inside `~/GitHub/kato8-decks` (set
`DECK_SITES_ROOT` before `npm run dev` to change that).

Each file is one KV write, so mind the free tier's 1,000 writes a day when
uploading big sites more than once.

## Game previews

An HTML game preview is a website deck with `kind: 'game'`. Same storage,
same upload, same `/d/<code>/`, and **the same passphrase gate** — the
passphrase, the cookie, the attempt limit and the no-index headers are
identical to a pitch deck's. A game is not less protected than a deck.

It differs in exactly two ways, both of which a game engine cannot run
without, and both narrower than they could be:

| | Website deck | Game preview |
|---|---|---|
| `script-src` | `'self'` | `'self' 'wasm-unsafe-eval'` |
| `worker-src` | — (inherits `'self'`) | `'self' blob:` |

`'wasm-unsafe-eval'` permits compiling WebAssembly and **nothing else** —
not `eval()`, not `new Function()`, which the broader `'unsafe-eval'` would
also allow. `blob:` is for the worker threads engines start, and for the
textures and audio they hand back to the page. Everything else is as strict
as a website deck: no other origin, no inline script, no framing, no forms.

Upload it with **What's in it → HTML game preview**, or
`npm run deck -- upload-game <folder> --title "…"`. A game stays a game
across re-uploads: `upload-site` and **Upload game version** on an existing
game both keep the kind rather than dropping it back to a website.

`.wasm` is served as `application/wasm` — exactly that, or the browser
refuses `WebAssembly.instantiateStreaming` and the game never starts.
Engine payloads (`.data`, `.unityweb`, `.pck`, `.bin`, `.mem`) and game
audio (`.mp3`, `.ogg`, `.wav`, `.m4a`) are served correctly too.

**Three things to check against a real build**, which can't be settled in
advance:

1. **Size.** 25 MB per file (KV's own per-value limit, not ours to raise)
   and 100 MB per deck. A Unity WebGL `.wasm` is routinely past 25 MB. If
   a build exceeds it, the files have to move to R2, which is a different
   storage binding and a real change — worth knowing before the build is
   final.
2. **Compression.** A Brotli- or gzip-precompressed export (`.wasm.br`,
   `.data.gz`) needs a `Content-Encoding` header the uploader doesn't record
   yet. Export uncompressed, or that grows a column.
3. **Threads.** A multi-threaded build needs `SharedArrayBuffer`, which
   needs `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`.
   They're deliberately not set: COEP `require-corp` also blocks any
   subresource without CORP headers, so it has to be switched on against a
   real build rather than guessed at.

## Analytics

Every deck page reports reading activity to a GA4 property kept just for
investor decks (separate from kato8studios.com's). The page never loads
Google's script: `public/track.js` sends events to this Worker
(`POST /e/<code>`), which checks them and forwards them through GA's
Measurement Protocol (`src/analytics.js`).

- **Events:** `deck_open`, `slide_view` / `slide_time` (slide decks),
  `section_view` / `section_time` / `scroll_depth` (website decks: any
  `main > section[data-n]` with an `id` and `data-label`), `deck_complete`,
  `fullscreen_on`, `outbound_click`, `deck_leave`. Time counts only while
  the tab is visible.
- **Per link:** each event carries `link_id`, the link's own name
  (`last-light`), so GA reads without a lookup table. With one link per deck
  that's the deck again rather than a person. The link's **note** never
  reaches Google: GA's terms forbid personal data, and a note may name an
  investor.
- **Added by the Worker, not the page:** `deck`, `deck_version`, `deck_kind`,
  `slide_total`, a tidied `page_location` (`/deck/<deck-id>`), and rough
  location from Cloudflare.
- Website decks need no changes: the Worker adds the script to their entry
  page.
- Bad links, unknown events and other origins get the same empty 204, and
  each link is rate-limited.

### Setting it up (once)

1. In Google Analytics, create a new property (e.g. "Kato.8 Investor
   Decks") with a **web** data stream (any URL; the Worker's is fine).
2. In the stream, under **Measurement Protocol API secrets**, create a
   secret.
3. Put the stream's measurement id (`G-…`) in `wrangler.toml` under
   `[vars]` as `GA_MEASUREMENT_ID`, and store the secret:
   `npx wrangler secret put GA_API_SECRET`. Deploy.
4. In **Admin → Custom definitions**, add event-scoped dimensions `deck`,
   `deck_version`, `deck_kind`, `link_id`, `slide_number`, `section_id`,
   `section_label`, `nav_method`, `url_host`, and metrics `seconds`,
   `seconds_visible`, `furthest`.
5. To check it: set `GA_DEBUG = "1"`, open a link, and watch
   **Admin → DebugView**. Set it back to `"0"` afterwards.

Until the measurement id and secret are both set, events are checked and
dropped, so local `wrangler dev` never sends anything.

## From the terminal

```bash
cd workers/pitch-decks
npm install      # first time only

npm run deck -- upload ~/Desktop/v2/Last_Light.pptx --title "Last Light"   # new deck
npm run deck -- upload ~/Desktop/v2/Last_Light_v14.pptx --deck last-light   # new version
npm run deck -- upload-site ~/GitHub/kato8-decks/last-light --title "Last Light"   # new website deck
npm run deck -- upload-site ~/GitHub/kato8-decks/last-light --deck last-light      # new version
npm run deck -- decks                                    # decks, kind, size, links
npm run deck -- rename last-light --title "Last Light (Seed)"
npm run deck -- delete-deck last-light --yes             # deck, slides or files, and its links

npm run deck -- link last-light                          # /d/last-light + a passphrase
npm run deck -- link last-light --code demo              # /d/demo instead
npm run deck -- link last-light --pass "Seed Round 2027" # choose the passphrase
npm run deck -- link last-light --no-pass                # a public deck
npm run deck -- list                                     # every link, on/off, note, passphrase
npm run deck -- passphrase last-light                    # a new passphrase, same address
npm run deck -- passphrase last-light --pass "…"         # or choose it
npm run deck -- passphrase last-light --no-pass          # remove it (makes the deck public)
npm run deck -- disable last-light                       # code or unique prefix
npm run deck -- enable last-light
npm run deck -- remove last-light                        # deletes the link for good
npm run deck -- rename-link last-light demo              # new address, old one stops
```

`link` takes the deck's own id as the address unless `--code` says otherwise,
so the usual case is one command per deck and no name to invent. An address is
lowercase letters, digits and single hyphens, 40 characters at most.

The title is shown on a slides deck's page (a website shows its own), but
never on the passphrase form, which says nothing about the deck at all. The
note is only for you: it shows in the panel, in `list`, and in the view logs.
Add `--local` to any command to use the local store.

**Who viewed what:** each page view is logged with the address, the deck and
the note. With one link per deck that's a count of views, not of people —
there's nothing to tell two readers of the same deck apart. Check the
Cloudflare dashboard under **Workers → kato8-pitch-decks → Logs**, or run
`npx wrangler tail`.

## Local development

```bash
npm test         # unit tests, no network
npm run dev      # Worker on http://127.0.0.1:8787, reading the local store
```

Run local store commands one at a time: it's a SQLite file, and parallel
`wrangler` calls fail with `SQLITE_BUSY`.

## Setup (once)

Uses the same Cloudflare account as `workers/investor-contact`.

```bash
npx wrangler login
npx wrangler kv namespace create DECKS     # put the printed id in wrangler.toml
npx wrangler kv namespace create SLIDES    # likewise, for the SLIDES binding
npm run deploy                             # prints the Worker URL
```

If the Worker URL differs from `LIVE_URL` in `scripts/kv.mjs`, update it (or
set `DECK_BASE_URL`) so new links print with the right address. Then upload
the decks to the live store, from the panel with **Live** selected or with
the commands above without `--local`.

Free-tier limits that matter: KV allows 1,000 writes a day, and each upload
writes one key per slide (or site file) plus two. Four decks of about 20 slides use about
90 writes.

**A kato8studios.com address:** the domain's DNS is at GoDaddy, so the
Worker can only use its `workers.dev` address for now. If the domain moves to
Cloudflare DNS, add a custom domain such as `decks.kato8studios.com` in the
Worker's settings and update `LIVE_URL`. Existing codes keep working on the
new address.
