import { useEffect, useRef, useState } from 'react'
import { heroContent } from 'kato8studios-site/src/components/Hero'
import { games } from 'kato8studios-site/src/data/games'
import { asset } from '../utils/asset'
import '../styles/kato8-studios-deck.css'
import '../styles/website-rebuild.css'

/**
 * Website rebuild experiment: the kato8studios.com home page redone in the
 * web-deck style (kato8-decks/WEB-DECK-STYLE.md), using the Kato.8 Studios
 * deck identity: cream and octopus pink on ink navy, display caps, Courier
 * labels, and each game section re-themed in that game's own colours.
 *
 * All copy comes from prod: the tagline from external-site's `heroContent`,
 * the games from external-site's `games` data, and the support pitch from its
 * SupportSection. Editing prod copy updates this page too. There is no
 * investor or financial content here.
 *
 * Styling reuses the Kato.8 Studios deck stylesheet (`.k8-deck`); the
 * site-only parts (site menu, cover art, game logos, socials) live in
 * website-rebuild.css under `.k8-web`.
 *
 * Renders without the sandbox Nav/Footer (see STANDALONE_ROUTES in App.jsx).
 */

const SITE = 'https://kato8studios.com'
const DECK = '/assets/sandbox/kato8-studios/deck'

// Per-game presentation: which deck theme each prod game takes on, its
// in-page anchor, and its flavour line. Copy comes from `games`.
const LOOK = {
  'universal-serial-blade': { id: 'usb', theme: 't-usb', card: 'c-usb', nav: 'USB', file: 'FILE 01 · UNIVERSAL_SERIAL_BLADE.EXE', flavour: '[ BLADE ONLINE ]' },
  'last-light': { id: 'last-light', theme: 't-ll', card: 'c-ll', nav: 'Last Light', file: 'SAVE 02 · LAST_LIGHT', flavour: 'NIGHT 01 · LANTERN LIT' },
  'big-boss-cleanup': { id: 'bbcu', theme: 't-bbcu', card: 'c-bbcu', nav: 'Big Boss Cleanup', file: 'STAGE 03 · BIG_BOSS_CLEANUP', flavour: 'ROUND OVER · CLEANUP BEGINS' },
}

const SHOWN = games.filter((g) => LOOK[g.slug])

// The same accounts as external-site's Footer (its list isn't exported).
const SOCIALS = [
  ['Instagram', 'https://www.instagram.com/kato.8_studios/', 'instagram'],
  ['TikTok', 'https://www.tiktok.com/@kato.8_studios', 'tiktok'],
  ['X', 'https://x.com/Kato8_Studios', 'x'],
  ['Bluesky', 'https://bsky.app/profile/kato-8.bsky.social', 'bluesky'],
  ['YouTube', 'https://www.youtube.com/@Kato.8Studios', 'youtube'],
  ['LinkedIn', 'https://www.linkedin.com/company/kato-8-studios/', 'linkedin'],
]

// Prod's SupportSection copy and GoFundMe embed.
const SUPPORT_TEXT =
  "Kato.8 is an indie studio built from passion, not a publisher's budget. Be part of the journey from the very beginning and help us bring retro-inspired games back to life."
const GOFUNDME = 'https://www.gofundme.com/f/help-launch-my-retro-game-studio'
const GOFUNDME_WIDGET = `${GOFUNDME}/widget/large?sharesheet=undefined&attribution_id=sl:0d310464-c723-4851-a424-bfe2bc8ec0a1`

const TOTAL = String(SHOWN.length + 3).padStart(2, '0')
const n = (i) => String(i).padStart(2, '0')

// Body copy for a game section: its gameplay paragraphs, minus a closing
// line that only repeats the tagline (or an opener that repeats the
// description shown as the subline).
function bodyFor(game) {
  return (game.gameplay ?? []).filter((p) => p !== game.tagline && p !== game.description)
}

function Head({ kicker, children, aside }) {
  return (
    <header className="frame-head">
      {aside && <p className="frame-top mono">{aside}</p>}
      <p className="kicker"><i className="play" aria-hidden="true"></i>{kicker}</p>
      <h2 className="reveal">{children}</h2>
    </header>
  )
}

export default function WebsiteRebuildPage() {
  const root = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('k8-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('#k8w-where-n')
    const bar = el.querySelector('#k8w-progress')
    const nav = el.querySelector('.sections')

    // Current section = the last one whose top has passed a line a third of
    // the way down the screen.
    let active = null
    let frame = 0
    function update() {
      frame = 0
      const line = window.innerHeight / 3
      let current = sections[0]
      for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s
      const max = html.scrollHeight - window.innerHeight
      bar.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`
      if (current === active) return
      active = current
      where.textContent = current.dataset.n
      for (const a of links.values()) a.classList.remove('active')
      const link = links.get(current.id)
      if (link) {
        link.classList.add('active')
        nav.scrollTo({ left: link.offsetLeft - nav.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' })
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    update()

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    el.querySelectorAll('.reveal').forEach((node) => io.observe(node))

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
      io.disconnect()
      html.classList.remove('k8-deck-page')
    }
  }, [])

  // Close the site menu on Escape or a click outside it.
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onClick = (e) => { if (!e.target.closest('.site-menu')) setMenuOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [menuOpen])

  return (
    <div className="k8-deck k8-web" ref={root}>
      <header className="topbar">
        <a className="brand" href="#cover" aria-label="Back to the top">
          <img src={asset(`${DECK}/kato8-logo.webp`)} alt="" width="24" height="25" />
          <span>KATO.8 STUDIOS</span>
        </a>
        <nav className="sections" aria-label="Sections">
          <ol>
            <li><a href="#games">Games</a></li>
            {SHOWN.map((g) => <li key={g.slug}><a href={`#${LOOK[g.slug].id}`}>{LOOK[g.slug].nav}</a></li>)}
            <li><a href="#support">Support</a></li>
          </ol>
        </nav>
        <span className="where" aria-hidden="true"><span id="k8w-where-n">01</span> / {TOTAL}</span>
        <div className={`site-menu${menuOpen ? ' open' : ''}`}>
          <button type="button" className="site-toggle" aria-label="Site menu" aria-expanded={menuOpen} aria-controls="k8w-site-links" onClick={() => setMenuOpen((o) => !o)}>
            <span className="site-toggle-label">Site</span>
            <i className="burger" aria-hidden="true"></i>
          </button>
          <div className="site-links" id="k8w-site-links" hidden={!menuOpen}>
            <p className="label">KATO8STUDIOS.COM</p>
            <ul>
              <li><a href={SITE}>Home</a></li>
              {SHOWN.map((g) => <li key={g.slug}><a href={`${SITE}/games/${g.slug}`}>{g.title}</a></li>)}
              <li><a href={`${SITE}/about-us`}>About Us</a></li>
              <li><a href={GOFUNDME} target="_blank" rel="noopener noreferrer">Support on GoFundMe ↗</a></li>
            </ul>
          </div>
        </div>
        <div className="progress" aria-hidden="true"><span id="k8w-progress"></span></div>
      </header>

      <main>

      <section id="cover" className="cover" data-n="01" data-label="Kato.8 Studios">
        <img className="cover-art" src={SHOWN[0].bgImage} alt="" width="2673" height="891" />
        <div className="wrap cover-inner">
          <img className="cover-logo" src={asset(`${DECK}/kato8-logo.webp`)} alt="Kato.8 Studios logo: a pink octopus in a blue circle" width="640" height="663" />
          <div>
            <p className="kicker"><i className="play" aria-hidden="true"></i>INDIE GAME STUDIO · CALIFORNIA</p>
            <h1 className="title">KATO.8<span>STUDIOS</span></h1>
            <p className="tagline">{heroContent.tagline}</p>
            <p className="mono dim small cover-foot">{SHOWN.map((g) => g.title.toUpperCase()).join(' · ')}</p>
            <p className="scroll-cue mono dim" aria-hidden="true">SCROLL ↓</p>
          </div>
        </div>
      </section>

      <section id="games" data-n="02" data-label="Our Games">
        <div className="wrap">
          <Head kicker="OUR GAMES" aside={`LIBRARY · ${SHOWN.length} TITLES IN DEVELOPMENT`}>Modern games, <em>retro-inspired.</em></Head>
          <div className="cols-3 cards">
            {SHOWN.map((g) => (
              <a className={`card title-card ${LOOK[g.slug].card} reveal`} href={`#${LOOK[g.slug].id}`} key={g.slug}>
                <span className="card-logo"><img src={g.cardLogo.src} alt={g.cardLogo.alt ?? `${g.title} logo`} loading="lazy" /></span>
                <h3>{g.title}</h3>
                <p className="muted">{g.tagline}</p>
                <span className="card-go mono">EXPLORE ↓</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {SHOWN.map((g, i) => {
        const look = LOOK[g.slug]
        const body = bodyFor(g)
        return (
          <section id={look.id} className={`game ${look.theme}`} data-n={n(i + 3)} data-label={g.title} key={g.slug}>
            <div className="wrap">
              <header className="game-bar mono"><span>{look.file}</span><span className="hi">{look.flavour}</span></header>
              <div className={`cols-2 game-intro${i % 2 ? ' flip' : ''}`}>
                <figure className="art reveal">
                  <img src={g.bgImage} alt={`${g.title} key art`} loading="lazy" />
                </figure>
                <div>
                  <img className="game-logo reveal" src={g.cardLogo.src} alt={g.cardLogo.alt ?? `${g.title} logo`} loading="lazy" />
                  <h2 className="sr-only">{g.title}</h2>
                  <p className="subline reveal">{g.tagline}</p>
                  {g.categories?.length > 0 && (
                    <ul className="chips mono">{g.categories.map((c) => <li key={c}>{c}</li>)}</ul>
                  )}
                  <div className="ctas">
                    {g.kickstarterUrl && (
                      <a className="btn btn-primary" href={g.kickstarterUrl} target="_blank" rel="noopener noreferrer">Back on Kickstarter ↗</a>
                    )}
                    <a className="btn" href={`${SITE}/games/${g.slug}`}>Game page →</a>
                  </div>
                </div>
              </div>
              <div className="game-copy">
                {body.map((p) => <p className="reveal" key={p.slice(0, 32)}>{p}</p>)}
              </div>
            </div>
          </section>
        )
      })}

      <section id="support" data-n={TOTAL} data-label="Support">
        <div className="wrap">
          <Head kicker="SUPPORT THE STUDIO" aside="GOFUNDME · COMMUNITY-BACKED">Help us build <em>something special.</em></Head>
          <div className="support-grid">
            <div>
              <p className="lede reveal">{SUPPORT_TEXT}</p>
              <div className="ctas">
                <a className="btn btn-primary" href={GOFUNDME} target="_blank" rel="noopener noreferrer">Support on GoFundMe ↗</a>
                <a className="btn" href={`${SITE}/about-us`}>About the studio →</a>
              </div>
            </div>
            <iframe
              className="gofundme reveal"
              src={GOFUNDME_WIDGET}
              title="Support Kato.8 Studios on GoFundMe"
              width="298"
              height="506"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      </main>

      <footer className="foot mono">
        <img className="foot-mark" src={asset(heroContent.logo.src)} alt={heroContent.logo.alt} width="160" height="77" loading="lazy" />
        <ul className="socials" aria-label="Social media links">
          {SOCIALS.map(([name, href, icon]) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name}>
                <img src={asset(`/assets/img/social/${icon}.svg`)} alt="" width="20" height="20" />
              </a>
            </li>
          ))}
        </ul>
        <span>KATO.8 STUDIOS · KATO8STUDIOS.COM</span>
        <span className="dim">Sandbox experiment · website rebuild in the web-deck style</span>
      </footer>
    </div>
  )
}
