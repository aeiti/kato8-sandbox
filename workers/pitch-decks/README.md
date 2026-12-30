# Pitch-deck Worker

Unlisted links for sharing pitch decks with investors. Each link looks like
`https://<worker-url>/d/q3Zk8V1nT0bXyR5mW2pLcA`, asks for the passphrase that
was sent with it, and then opens a Kato.8-branded slide viewer: arrow keys,
swipe, clicking either side of the slide, and full screen. There's no download
button.

Every investor gets their own link **and** their own passphrase, for one deck
each, so a link can be switched off or its passphrase changed for one person
without touching anyone else's.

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

How the links stay private:

- **Each link has its own passphrase** (see [Passphrases](#passphrases)),
  so the link alone opens nothing: a forwarded URL lands on the passphrase
  form. Send the link and the passphrase by different routes — the link in an
  email, the passphrase in a text or over the phone.
- Each code is 128 random bits, which is far too many to guess.
- Nothing links to them, `robots.txt` disallows everything, and every
  response is marked `noindex`.
- Slides are only served through a working link. **Switching a link off
  takes about a minute:** Cloudflare caches each link for 60 seconds (KV's
  minimum), so it keeps opening until then. The panel shows "Off in 45s"
  while it spreads; deleting and regenerating behave the same. Someone who
  already has the deck open keeps reading until they reload, and their
  browser may keep slides or site files for up to five minutes.
- A switched-off link, a deleted deck and a link that never existed all show
  the same "not available" page.
- A link made without a passphrase (**Passphrase** unticked, or `--no-pass`)
  opens for anyone who has it, as every link did before passphrases. Links
  made before then still work that way; give one a passphrase whenever you
  like, its address doesn't change.
- Whoever is reading can still screenshot a slide.

## Passphrases

A passphrase looks like `K7F2-9QXM-3BVT`: twelve characters with no I, L, O,
U, 0 or 1, so none of it is ambiguous read down a phone. That's about 59 bits
— and the Worker allows ten guesses a link, then one more every 30 seconds, so
guessing is hopeless. Type it in any case, with or without the dashes.

You can set your own instead (`--pass "…"`), and then it's matched exactly,
since its capitals and punctuation may be deliberate.

- **Entering it** sets a cookie for that one link, good for 12 hours. The
  cookie is signed with the passphrase itself, so there's no secret to deploy
  and nothing to rotate.
- **Changing a passphrase** therefore locks out everyone who used the old one,
  mid-read, as soon as the change spreads (about a minute) — without changing
  the link's address, so you only have to send the new passphrase. Use this
  when a passphrase has been passed around; use **Regenerate** when the *link*
  has.
- **Where to see it:** the panel's Links tab shows every passphrase (click one
  to copy it), and `npm run deck -- list` prints them. They're stored as typed,
  so one can always be read back and sent again.
- Unlocking is logged next to views (`unlocked` / `refused`), with the link's
  note, in the Cloudflare dashboard's Worker logs.
- **Both halves have to leak** for a deck to leak. One on its own is useless.

## Admin panel

The easiest way to manage everything: run `npm run dev` in the sandbox root
and open <http://localhost:5173/__decks> (also linked from `/__admin` and
`/__bios`). There you can upload a deck, upload a new version, rename or
delete it, and make, copy, switch off, annotate, regenerate and delete its
links, and copy, change or remove each link's passphrase. Give each investor their own link, so you can switch one off without
affecting the others. New links come with a passphrase; untick
**Passphrase** on the form for one that opens on its own. **Regenerate** (after a confirm) gives a link a new
address for the same deck and note, and the old address stops working: use
it when a link has been forwarded. Send the investor the new one.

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

Upload from the panel (**Upload website deck**, with the folder's path, or
**Upload website version** on any deck) or the terminal (below). A new
version replaces the deck, of either kind, for every link at once. The
panel only accepts folders inside `~/GitHub/kato8-decks` (set
`DECK_SITES_ROOT` before `npm run dev` to change that).

Each file is one KV write, so mind the free tier's 1,000 writes a day when
uploading big sites more than once.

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
- **Per investor:** each event carries `link_id`, the first 6 characters of
  the link code, shown as "GA xxxxxx" on each link in `/__decks`. The code
  itself and the link's note never reach Google; match ids to notes in the
  panel.
- **Added by the Worker, not the page:** `deck`, `deck_version`, `deck_kind`,
  `slide_total`, a code-free `page_location` (`/deck/<deck-id>`), and rough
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

npm run deck -- link last-light --note "Jane, Acme Ventures"   # prints the link and its passphrase
npm run deck -- link last-light --pass "Seed Round 2027"       # choose the passphrase
npm run deck -- link last-light --no-pass                      # a link that opens on its own
npm run deck -- list                                     # every link, on/off, note, passphrase
npm run deck -- passphrase q3Zk8V                        # a new passphrase, same link
npm run deck -- passphrase q3Zk8V --pass "…"             # or choose it
npm run deck -- passphrase q3Zk8V --no-pass              # remove it
npm run deck -- disable q3Zk8V                           # code or unique prefix
npm run deck -- enable q3Zk8V
npm run deck -- remove q3Zk8V                            # deletes the link for good
npm run deck -- regenerate q3Zk8V                        # new address, old one stops
```

The title is shown on a slides deck's page (a website shows its own), but
never on the passphrase form, which says nothing about the deck at all. The
note is only for you: it shows in the panel, in `list`, and in the view logs. Add `--local` to any command to use
the local store.

**Who viewed what:** each page view is logged with the deck and the link's
note. Check the Cloudflare dashboard under **Workers → kato8-pitch-decks →
Logs**, or run `npx wrangler tail`.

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
