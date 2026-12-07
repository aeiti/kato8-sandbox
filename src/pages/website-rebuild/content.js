/**
 * Shared data for the website rebuild experiment (/website-rebuild/*).
 *
 * Game copy comes live from external-site's `games` data. The few strings
 * below are copied from prod because external-site doesn't export them:
 * the home SupportSection pitch, the About page's `aboutContent`, the
 * GoFundMe embed, and the Footer's social accounts. Keep them in step with
 * prod by hand.
 */
import { games } from 'kato8studios-site/src/data/games'

export const BASE = '/website-rebuild'
export const LIVE_SITE = 'https://kato8studios.com'

// Per-game presentation: which deck theme each prod game takes on, its
// anchor on the home page, and its flavour lines.
export const LOOK = {
  'universal-serial-blade': { id: 'usb', theme: 't-usb', card: 'c-usb', nav: 'USB', file: 'FILE 01 · UNIVERSAL_SERIAL_BLADE.EXE', flavour: '[ BLADE ONLINE ]' },
  'last-light': { id: 'last-light', theme: 't-ll', card: 'c-ll', nav: 'Last Light', file: 'SAVE 02 · LAST_LIGHT', flavour: 'NIGHT 01 · LANTERN LIT' },
  'big-boss-cleanup': { id: 'bbcu', theme: 't-bbcu', card: 'c-bbcu', nav: 'Big Boss Cleanup', file: 'STAGE 03 · BIG_BOSS_CLEANUP', flavour: 'ROUND OVER · CLEANUP BEGINS' },
}

export const GAMES = games.filter((g) => LOOK[g.slug])
export const gamePath = (slug) => `${BASE}/games/${slug}`
export const ABOUT_PATH = `${BASE}/about-us`

// Gameplay paragraphs minus a closing line that only repeats the tagline,
// or an opener that repeats the description.
export const gameplayFor = (game) => (game.gameplay ?? []).filter((p) => p !== game.tagline && p !== game.description)
export const storyFor = (game) => (game.story ?? []).filter((p) => p !== game.tagline && p !== game.description)

export const GOFUNDME = 'https://www.gofundme.com/f/help-launch-my-retro-game-studio'
export const GOFUNDME_WIDGET = `${GOFUNDME}/widget/large?sharesheet=undefined&attribution_id=sl:0d310464-c723-4851-a424-bfe2bc8ec0a1`

// external-site SupportSection (home page).
export const HOME_SUPPORT =
  "Kato.8 is an indie studio built from passion, not a publisher's budget. Be part of the journey from the very beginning and help us bring retro-inspired games back to life."

// external-site AboutPage `aboutContent`.
export const ABOUT = {
  about: {
    heading: 'About Us',
    body:
      'Kato.8 Studios is dedicated to reviving the heart of gaming. We create games for gamers, by gamers; crafting meaningful, human-centered experiences inspired by the classics that shaped us. Our mission is to foster a studio culture where every developer is valued and heard, ensuring that creativity thrives. We are committed to delivering authentic worlds filled with genuine passion, while continually engaging with our community to evolve and innovate.',
  },
  whyKato8: {
    heading: 'Why Kato.8?',
    body:
      'Kato.8 Studios is named after its founder Terry\'s dog, Kato, with the "8" inspired by a stuffed plush toy that was his favorite chew toy. The name is deeply personal and reflects the heart behind why this studio exists. Kato was a constant source of joy, playfulness, and inspiration in Terry\'s life, and that spirit is something the studio wants carried into the work we do. Kato.8 serves as a reminder to build something meaningful, playful, and heartfelt: both in the games we create and in the kind of creative culture we strive to foster.',
  },
  documentary: {
    heading: 'Kato.8 Studios | Making the studio - Episode 1 (Pre-Production)',
    youtubeEmbedUrl: 'https://www.youtube.com/embed/ofTrhSSZ4DY?si=8Y-tiZnOalba4uFA',
  },
  support: {
    heading: 'Support Kato.8',
    body:
      "If you'd like to support the early stages of Kato.8's journey, you can learn more about our plans and contribute through our GoFundMe. Every bit of support helps move the studio one step closer to our first release.",
  },
}

// external-site Footer `footerSocials` (not exported there).
export const SOCIALS = [
  ['Instagram', 'https://www.instagram.com/kato.8_studios/', 'instagram'],
  ['TikTok', 'https://www.tiktok.com/@kato.8_studios', 'tiktok'],
  ['X', 'https://x.com/Kato8_Studios', 'x'],
  ['Bluesky', 'https://bsky.app/profile/kato-8.bsky.social', 'bluesky'],
  ['YouTube', 'https://www.youtube.com/@Kato.8Studios', 'youtube'],
  ['LinkedIn', 'https://www.linkedin.com/company/kato-8-studios/', 'linkedin'],
]

export const n2 = (i) => String(i).padStart(2, '0')
