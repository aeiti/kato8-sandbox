# Pitch-deck Worker

Unlisted links for sharing pitch decks with investors. Each link looks like
`https://<worker-url>/d/q3Zk8V1nT0bXyR5mW2pLcA` and shows a Kato.8-branded
page with the Google Slides deck embedded. Edits in Slides appear on the link
straight away.

**Why a Worker and not a page on the site:** this repo and external-site are
both public on GitHub, so a "hidden" page committed to either can be found by
reading the code. Here the list of links lives in a Cloudflare KV namespace,
and the repo only holds the code that reads it.

How the links stay private:

- Each code is 128 random bits, which is far too many to guess.
- Nothing links to them, `robots.txt` disallows everything, and every
  response is marked `noindex`.
- A disabled link and a link that never existed show the same "not
  available" page.
- No log-ins. Anyone who has a link can open it, so treat the link like the
  deck itself.

## Admin panel

The easiest way to manage links: run `npm run dev` in the sandbox root and
open <http://localhost:5173/__decks> (also linked from `/__admin` and
`/__bios`). From there you can create a link, copy or open it, turn it off
and on, edit its title or note, and delete it. Links are grouped by deck,
and **+ Link for another investor** pre-fills the form for that deck.

There's no Push: changes go straight to Cloudflare KV. The **Live / Local**
switch picks the real links or `wrangler dev`'s local store for testing.
The panel is dev-only (`scripts/dev-admin/decks-plugin.mjs`) and never
part of the built site.

The terminal commands below do the same things.

## Adding a deck

1. In Google Slides or Drive, click **Share** and set **General access** to
   **Anyone with the link: Viewer**. Without this the deck area stays blank.
   In the same dialog's ⚙ settings, consider unticking **Viewers can
   download, print and copy**.

   Native Google Slides decks use Slides' embed, which looks best. PowerPoint
   or PDF files stored in Drive (links with `rtpof=true`, or
   `drive.google.com/file/d/…`) still work, shown in Drive's viewer. To get
   the Slides look for a PowerPoint, open it and use **File → Save as Google
   Slides**, then make the link from the new copy.
2. Create the link (or use the admin panel):

   ```bash
   cd workers/pitch-decks
   npm install            # first time only
   npm run deck -- add "https://docs.google.com/presentation/d/…/edit" --title "Seed round" --note "Jane, Acme Ventures"
   ```

   This prints the link to send. The title appears on the page. The note is
   only for you: it shows in `list` and in the view logs.

Every `add` creates a new link, so you can give each investor their own link
to the same deck and switch it off on its own.

## Managing links

```bash
npm run deck -- list               # every link, on/off, title, note
npm run deck -- disable q3Zk8V     # code or a unique prefix; reversible
npm run deck -- enable q3Zk8V
npm run deck -- remove q3Zk8V      # deletes it for good
```

Changes reach every Cloudflare location within about a minute.

**Who viewed what:** each view is logged with the deck's title and note.
Check the Cloudflare dashboard under **Workers → kato8-pitch-decks → Logs**,
or run `npx wrangler tail`.

## Local development

```bash
npm test                  # unit tests, no network
npm run dev               # Worker on http://127.0.0.1:8787
npm run deck -- add <slides-url> --title "Test" --local
```

`--local` reads and writes `wrangler dev`'s local store, not the live links.

## Setup (once)

Uses the same Cloudflare account as `workers/investor-contact`.

```bash
npx wrangler login
npx wrangler kv namespace create DECKS    # put the printed id in wrangler.toml
npm run deploy                            # prints the Worker URL
```

If the Worker URL differs from `LIVE_URL` in `scripts/deck.mjs`, update it
(or set `DECK_BASE_URL`) so `add` and `list` print working links.

**A kato8studios.com address:** the domain's DNS is at GoDaddy, so the
Worker can only use its `workers.dev` address for now. If the domain moves to
Cloudflare DNS, add a custom domain such as `decks.kato8studios.com` in the
Worker's settings and update `LIVE_URL`. Existing codes keep working on the
new address.
