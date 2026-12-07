/**
 * Single source of truth for per-route SEO metadata in the sandbox.
 * Consumed by:
 *   - App.jsx at runtime, which renders one `<Seo>` from `getRouteMeta()`
 *     for the current route (pages don't render their own).
 *   - `scripts/prerender.mjs` at build time, which iterates
 *     `listPrerenderRoutes()` and bakes the right meta tags into each
 *     route's static HTML file so crawlers (Discord, Slack, X) see them
 *     on first byte.
 *
 * Mirrors the shape of external-site/src/data/seo-config.js so the
 * mental model transfers between the two repos.
 *
 * SITE.url should include the Pages subpath — canonical URLs are built
 * by `canonicalUrl()`, which appends the pathname with a trailing slash
 * (GitHub Pages 301-redirects `/route` to `/route/`).
 *
 * Preview images: `scripts/capture-og.mjs` (`npm run og:capture`)
 * screenshots every prerendered route at 1200×630 into
 * `public/assets/og/` and records them in `og-images.js`. `ogImageFor()`
 * picks a route's screenshot up from there; a route with no screenshot
 * yet falls back to `SITE.defaultImage` with a small `summary` card.
 */

import { previewEntries } from '../previews/entries.js'
import { crowdfundingGames } from './crowdfundingGames.js'
import { ogImages } from './og-images.js'

export const SITE = {
  url: 'https://aeiti.github.io/kato8-sandbox',
  name: 'Kato.8 Sandbox',
  defaultImage: '/assets/img/kato-webclip.png',
  twitterCard: 'summary_large_image',
  // Size of the captured screenshots (scripts/capture-og.mjs).
  ogImageWidth: 1200,
  ogImageHeight: 630,
}

export function canonicalUrl(pathname) {
  const p = pathname.endsWith('/') ? pathname : `${pathname}/`
  return `${SITE.url}${p}`
}

// The route's captured screenshot, or null when it hasn't been captured.
export function ogImageFor(pathname) {
  const key = pathname !== '/' ? pathname.replace(/\/$/, '') : pathname
  return ogImages[key] || null
}

const HOME_TITLE = 'Kato.8 Sandbox'
const HOME_DESC =
  'Design experiments, component previews, and prototypes for the Kato.8 Studios main site.'

export const staticRoutes = {
  '/': {
    title: HOME_TITLE,
    description: HOME_DESC,
    ogTitle: HOME_TITLE,
    ogDescription: HOME_DESC,
  },
  '/components': {
    title: 'Components | Kato.8 Sandbox',
    description:
      'Every component from the Kato.8 main site rendered in isolation for team review — nav, footer, hero, game cards, forms, and more.',
    ogTitle: 'Components — Kato.8 Sandbox',
    ogDescription:
      'Team-review gallery: every main-site component in isolation, live from the source.',
  },
  '/kickstarter-buttons': {
    title: 'Kickstarter Button | Kato.8 Sandbox',
    description:
      'Nine hover variants across three axes (shadow, motion, color) for the Kickstarter CTA. For team review.',
    ogTitle: 'Kickstarter Button',
    ogDescription:
      'Nine hover variants for the Kickstarter CTA, side-by-side for team review.',
  },
  '/kickstarter-button-v2': {
    title: 'Kickstarter Button v2 | Kato.8 Sandbox',
    description:
      'Flatter, "official-partner" take on the Kickstarter CTA — a response to v1 reading as designed-by-AI. Side-by-side with v1 for review.',
    ogTitle: 'Kickstarter Button v2',
    ogDescription:
      'Flatter, official-partner take on the Kickstarter CTA. Compare against v1.',
  },
  '/our-story-timeline': {
    title: 'Our Story timeline | Kato.8 Sandbox',
    description:
      'Milestone timeline proposed for the About page — alternating cards around a centered line, collapsing to a left rail on mobile. WIP preview.',
    ogTitle: 'Our Story timeline',
    ogDescription:
      'About-page milestone timeline preview — alternating cards, mobile left-rail collapse.',
  },
  '/newsletter-on-about': {
    title: 'Newsletter on About | Kato.8 Sandbox',
    description:
      'NewsletterSignup mounted below the Support Kato.8 section on the About page, with tightened top spacing. WIP preview.',
    ogTitle: 'Newsletter on About',
    ogDescription:
      'Preview of NewsletterSignup mounted on the About page with tightened spacing.',
  },
  '/investors': {
    title: 'Investors | Kato.8 Sandbox',
    description:
      'Prototype investor / publisher page for Kato.8: a cobalt hero band with the nav’s pink→peach wave, highlight cards, a strip of the studio’s three games, and a contact form for investors and publishers. Adds an "Investors" nav tab. WIP preview.',
    ogTitle: 'Investors — page prototype',
    ogDescription:
      'Prototype investor / publisher page: cobalt hero, games strip, and contact form, with a new Investors nav tab.',
  },
  '/archive': {
    title: 'Archive | Kato.8 Sandbox',
    description:
      'Earlier versions of Kato.8 sandbox pages, kept for reference after they were replaced.',
    ogTitle: 'Archive — Kato.8 Sandbox',
    ogDescription: 'Retired sandbox pages, kept for reference.',
  },
  '/archive/investors-v1': {
    title: 'Investors (original) | Kato.8 Sandbox',
    description:
      'Archived: the original Kato.8 investor / publisher page prototype, with a plain hero, highlight cards, and the contact form. Replaced by the color design on 2026-10-28.',
    ogTitle: 'Investors page — original (archived)',
    ogDescription:
      'Archived first version of the investor / publisher page, replaced by the color design.',
  },
  '/crowdfunding-games': {
    title: 'Crowdfunding Games | Kato.8 Sandbox',
    description:
      'Full-page preview of the crowdfunding games landing page — heading + a grid of demo game cards, each linking to its detail page.',
    ogTitle: 'Crowdfunding Games — page preview',
    ogDescription:
      'Preview of the crowdfunding games landing page and its per-game detail pages.',
  },
  '/studio-bios-coded': {
    title: 'Studio Bios (Coded Cards) | Kato.8 Sandbox',
    description:
      'Meet-the-team page prototype: each studio member’s bio rendered as a collector’s card drawn in code, each in their own Pokémon, Magic, or Yu-Gi-Oh! frame, grouped by team.',
    ogTitle: 'Studio Bios — coded cards',
    ogDescription:
      'The Kato.8 team as collector cards — Studio, USB, Last Light, and BBCU, each member in their own Pokémon, Magic, or Yu-Gi-Oh! frame.',
  },
  '/studio-bios-designed': {
    title: 'Studio Bios (Designer Cards) | Kato.8 Sandbox',
    description:
      'Meet-the-team page prototype using the studio’s finished trading-card artwork: each member’s photo in their Pokémon, Magic, or Yu-Gi-Oh! frame, grouped by team, with cards that flip to show their backs.',
    ogTitle: 'Studio Bios — designer cards',
    ogDescription:
      'The Kato.8 team on the studio’s own trading-card frames — Studio, USB, Last Light, and BBCU. Click a card to flip it.',
  },
  '/archive/home-usb-background': {
    title: 'Home — USB Background | Kato.8 Sandbox',
    description:
      'Archived home-page look: hero over a fixed USB cover-art parallax backdrop with cleaned-up game cards.',
    ogTitle: 'Home — USB Background — page preview',
    ogDescription:
      'Archived home page snapshot with the parallax USB cover-art background and cleaned-up game cards.',
  },
  '/last-light-deck': {
    title: 'Last Light web deck | Kato.8 Sandbox',
    description: 'The Last Light pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
    ogTitle: 'Last Light web deck — page preview',
    ogDescription: 'The Last Light pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  '/last-light-slides': {
    title: 'Last Light slide viewer | Kato.8 Sandbox',
    description: 'Demo of the investor slide viewer: the Last Light deck as slides with arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
    ogTitle: 'Last Light slide viewer — page preview',
    ogDescription: 'Demo of the investor slide viewer: the Last Light deck as slides with arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  '/usb-slides': {
    title: 'Universal Serial Blade slide viewer | Kato.8 Sandbox',
    description: 'The Universal Serial Blade investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
    ogTitle: 'Universal Serial Blade slide viewer — page preview',
    ogDescription: 'The Universal Serial Blade investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  '/big-boss-cleanup-slides': {
    title: 'Big Boss Cleanup slide viewer | Kato.8 Sandbox',
    description: 'The Big Boss Cleanup investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
    ogTitle: 'Big Boss Cleanup slide viewer — page preview',
    ogDescription: 'The Big Boss Cleanup investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  '/kato8-studios-slides': {
    title: 'Kato.8 Studios slide viewer | Kato.8 Sandbox',
    description: 'The Kato.8 Studios investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
    ogTitle: 'Kato.8 Studios slide viewer — page preview',
    ogDescription: 'The Kato.8 Studios investor deck in the slide viewer: arrow keys, swipe, click-to-advance and full screen; phones scroll a stacked column. Financial figures are placeholders.',
  },
  '/usb-deck': {
    title: 'Universal Serial Blade web deck | Kato.8 Sandbox',
    description: 'The Universal Serial Blade pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
    ogTitle: 'Universal Serial Blade web deck — page preview',
    ogDescription: 'The Universal Serial Blade pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  '/big-boss-cleanup-deck': {
    title: 'Big Boss Cleanup web deck | Kato.8 Sandbox',
    description: 'The Big Boss Cleanup pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
    ogTitle: 'Big Boss Cleanup web deck — page preview',
    ogDescription: 'The Big Boss Cleanup pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  '/kato8-studios-deck': {
    title: 'Kato.8 Studios web deck | Kato.8 Sandbox',
    description: 'The Kato.8 Studios pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
    ogTitle: 'Kato.8 Studios web deck — page preview',
    ogDescription: 'The Kato.8 Studios pitch deck rebuilt as one scrolling page: sticky section nav, scroll reveals, deck styling. Design preview; financial figures are placeholders.',
  },
  '/website-rebuild': {
    title: 'Website rebuild | Kato.8 Sandbox',
    description: 'The kato8studios.com site rebuilt in the web-deck style, entered from its home page: Kato.8 Studios deck look (pink on ink navy), sticky section nav and progress bar, a site menu, and each game section re-themed in its own colours. Copy comes live from prod.',
    ogTitle: 'Website rebuild — web-deck style',
    ogDescription: 'The kato8studios.com site rebuilt in the web-deck style, entered from its home page: Kato.8 Studios deck look (pink on ink navy), sticky section nav and progress bar, a site menu, and each game section re-themed in its own colours. Copy comes live from prod.',
  },
  '/website-rebuild/games/universal-serial-blade': {
    title: 'Universal Serial Blade — website rebuild | Kato.8 Sandbox',
    description: 'The Universal Serial Blade game page from the website rebuild experiment, in the web-deck style: Upgrade your body. Discover the truth.',
    ogTitle: 'Universal Serial Blade — website rebuild',
    ogDescription: 'The Universal Serial Blade game page from the website rebuild experiment, in the web-deck style: Upgrade your body. Discover the truth.',
  },
  '/website-rebuild/games/last-light': {
    title: 'Last Light — website rebuild | Kato.8 Sandbox',
    description: 'The Last Light game page from the website rebuild experiment, in the web-deck style: Scavenge. Build. Survive the night.',
    ogTitle: 'Last Light — website rebuild',
    ogDescription: 'The Last Light game page from the website rebuild experiment, in the web-deck style: Scavenge. Build. Survive the night.',
  },
  '/website-rebuild/games/big-boss-cleanup': {
    title: 'Big Boss Cleanup — website rebuild | Kato.8 Sandbox',
    description: 'The Big Boss Cleanup game page from the website rebuild experiment, in the web-deck style: Someone has to clean up the heroes\' mess.',
    ogTitle: 'Big Boss Cleanup — website rebuild',
    ogDescription: 'The Big Boss Cleanup game page from the website rebuild experiment, in the web-deck style: Someone has to clean up the heroes\' mess.',
  },
  '/website-rebuild/about-us': {
    title: 'About Us — website rebuild | Kato.8 Sandbox',
    description: 'The About page from the website rebuild experiment, in the web-deck style: the studio, the story behind the name, the documentary, and how to support Kato.8.',
    ogTitle: 'About Us — website rebuild',
    ogDescription: 'The About page from the website rebuild experiment, in the web-deck style: the studio, the story behind the name, the documentary, and how to support Kato.8.',
  },
  // ADMIN:SEO-ROUTES — pages created from the dev admin panel insert their
  // entry above this line. Keep it as the last line of staticRoutes.
}

// Per-component preview routes, derived from the registry so adding a
// new preview automatically gets prerendered without a second edit here.
export const componentRoutes = Object.fromEntries(
  previewEntries.map((entry) => [
    entry.name,
    {
      title: `${entry.label} | Kato.8 Sandbox`,
      description: entry.description,
      ogTitle: `${entry.label} — Component preview`,
      ogDescription: entry.description,
    },
  ]),
)

// Per-game meta for the crowdfunding demo detail pages
// (`/crowdfunding-games/:slug`). The dev admin panel (/__admin →
// Crowdfunding) rewrites this slug list whenever it saves the games, so
// added/renamed/deleted games keep their prerendered OG pages. Title and
// description come from the game's own entry in crowdfundingGames.js
// (import-free, so still Node-loadable by the prerender script), falling
// back to generic copy for a slug with no matching game.
const CROWDFUNDING_SLUGS = [
  'dead-hour',
  'hollowbrook-apothecary',
  'hotdog-hustler',
  'boardwalk',
  'blind-slight',
  'game-six',
]

export const crowdfundingGameRoutes = Object.fromEntries(
  CROWDFUNDING_SLUGS.map((slug) => {
    const game = crowdfundingGames.find((g) => g.slug === slug)
    const name = game?.title || 'Crowdfunding Game'
    const description =
      game?.description ||
      'Preview of a crowdfunding demo game detail page — cover, title, tags, and description. Placeholder content.'
    return [
      slug,
      {
        title: `${name} | Kato.8 Sandbox`,
        description,
        ogTitle: `${name} — crowdfunding game preview`,
        ogDescription: description,
      },
    ]
  }),
)

export const NOT_FOUND_META = {
  title: 'Not found | Kato.8 Sandbox',
  description: "The page you're looking for doesn't exist.",
  noindex: true,
}

export function getRouteMeta(pathname) {
  if (staticRoutes[pathname]) return staticRoutes[pathname]
  const m = pathname.match(/^\/components\/([^/]+)\/?$/)
  if (m && componentRoutes[m[1]]) return componentRoutes[m[1]]
  const cf = pathname.match(/^\/crowdfunding-games\/([^/]+)\/?$/)
  if (cf && crowdfundingGameRoutes[cf[1]]) return crowdfundingGameRoutes[cf[1]]
  return null
}

// All routes the prerender script emits static HTML for.
export function listPrerenderRoutes() {
  return [
    ...Object.keys(staticRoutes),
    ...Object.keys(componentRoutes).map((name) => `/components/${name}`),
    ...Object.keys(crowdfundingGameRoutes).map((slug) => `/crowdfunding-games/${slug}`),
  ]
}
