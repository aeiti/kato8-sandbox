/**
 * Home-page listing data — the three sections rendered on `/`:
 * Browse (`sections`), Pages (`pages`), Pitch Decks (`decks`), and
 * Experiments (`experiments`).
 *
 * Split out of `HomePage.jsx` so the dev-only home manager
 * (`scripts/dev-admin/`, reachable at http://localhost:5173/__admin
 * during `npm run dev`) can rewrite these arrays in place without
 * touching JSX. Each array is a plain-data literal: keep it that way
 * (no imports, no expressions) so the manager's serializer can parse
 * and re-emit it. Comments inside the arrays are dropped on save.
 *
 * Entry shapes:
 *   sections:    { path, title, description }
 *   pages:       { path, title, source, description }
 *   decks:       { path, title, source, description }  (same shape as pages)
 * On the home page, decks whose path ends in `-slides` are listed under
 * "Slides"; the rest under "Web decks".
 *   experiments: { path, title, active, description }
 * `active` drives the Active/Concluded badge on the Experiments list.
 * `source` (pages and decks) is the page's React source file under src/pages/;
 * the dev admin panel edits it in place and lives-previews it, and the
 * admin's "Add page" scaffolds the file + wires its route in src/App.jsx.
 */

export const sections = [
  {
    path: '/components',
    title: 'Components',
    description:
      'Every component from the main site (Nav, Footer, Hero, GameCard, forms, etc.), rendered in isolation for review.',
  },
  {
    path: '/archive',
    title: 'Archive',
    description: 'Earlier versions of sandbox pages, kept for reference after they were replaced (e.g. the original investor page).',
  },
]

export const pages = [
  {
    path: '/crowdfunding-games',
    title: 'Crowdfunding Games',
    source: 'src/pages/CrowdfundingGamesPage.jsx',
    description: 'Full-page preview of the crowdfunding games landing plus its six per-game detail pages (main-section layout, placeholder content). Live on staging; previewed here for review.',
  },
]

export const decks = [
  {
    path: '/last-light-deck',
    title: 'Last Light web deck',
    source: 'src/pages/LastLightDeckPage.jsx',
    description: 'The Last Light pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  {
    path: '/last-light-slides',
    title: 'Last Light slide viewer',
    source: 'src/pages/LastLightSlidesPage.jsx',
    description: 'Demo of the investor slide viewer: the Last Light deck as slides with arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  {
    path: '/usb-deck',
    title: 'Universal Serial Blade web deck',
    source: 'src/pages/UsbDeckPage.jsx',
    description: 'The Universal Serial Blade pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  {
    path: '/usb-slides',
    title: 'Universal Serial Blade slide viewer',
    source: 'src/pages/UsbSlidesPage.jsx',
    description: 'The Universal Serial Blade investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  {
    path: '/big-boss-cleanup-deck',
    title: 'Big Boss Cleanup web deck',
    source: 'src/pages/BigBossCleanupDeckPage.jsx',
    description: 'The Big Boss Cleanup pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  {
    path: '/big-boss-cleanup-slides',
    title: 'Big Boss Cleanup slide viewer',
    source: 'src/pages/BigBossCleanupSlidesPage.jsx',
    description: 'The Big Boss Cleanup investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  {
    path: '/kato8-studios-deck',
    title: 'Kato.8 Studios web deck',
    source: 'src/pages/Kato8StudiosDeckPage.jsx',
    description: 'The Kato.8 Studios pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  {
    path: '/kato8-studios-slides',
    title: 'Kato.8 Studios slide viewer',
    source: 'src/pages/Kato8StudiosSlidesPage.jsx',
    description: 'The Kato.8 Studios investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
]

export const experiments = [
  {
    path: '/website-rebuild',
    title: 'Website rebuild — web-deck style',
    active: true,
    description: 'The kato8studios.com site rebuilt in the web-deck style, entered from its home page: Kato.8 Studios deck look (pink on ink navy), sticky section nav and progress bar, a site menu, and each game section re-themed in its own colours. Copy comes live from prod.',
  },
  {
    path: '/studio-bios-coded',
    title: 'Studio Bios — coded cards',
    active: true,
    description: 'Meet-the-team page with cards built in code: each studio member’s bio dealt out as a collector’s card drawn in CSS in their own Pokémon, Magic, or Yu-Gi-Oh! frame, grouped by team: Studio, USB, Last Light, and BBCU.',
  },
  {
    path: '/studio-bios-designed',
    title: 'Studio Bios — designer cards',
    active: true,
    description: 'Same team page using the designer’s finished card art instead of coded frames; cards flip on click to show their frame’s back.',
  },
  {
    path: '/investors',
    title: 'Investors page',
    active: true,
    description: 'Prototype investor / publisher page: a dark-cobalt hero carrying the nav’s pink→peach wave, highlight cards, a strip of the three studio games, and a contact form for investors and publishers. Adds an "Investors" tab to the top nav (vendored SandboxNav). Not yet on external-site main.',
  },
  {
    path: '/kickstarter-button-v2',
    title: 'Kickstarter Button v2',
    active: false,
    description: 'Flatter, "official-partner" take on the shipped Kickstarter CTA — response to v1 reading as designed-by-AI. Side-by-side with v1 for team review.',
  },
  {
    path: '/our-story-timeline',
    title: 'Our Story timeline',
    active: false,
    description: 'Milestone timeline proposed for the bottom of the About page — alternating cards zigzag around a centered line, collapsing to a left rail on mobile. WIP from external-site branch about-timeline-section; vendored here (not yet on main).',
  },
  {
    path: '/newsletter-on-about',
    title: 'Newsletter on About',
    active: false,
    description: 'NewsletterSignup mounted below the Support Kato.8 section on the About page, with the top spacing tightened so the form hugs the section above. WIP from external-site branch mount-newsletter-on-about.',
  },
  {
    path: '/kickstarter-buttons',
    title: 'Kickstarter Button',
    active: false,
    description: 'Nine hover variants across three axes (shadow, motion, color) for the Kickstarter CTA. Top pick shipped to prod 2026-07-29; page kept as the historical record.',
  },
]
