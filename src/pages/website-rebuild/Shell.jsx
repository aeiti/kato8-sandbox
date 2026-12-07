import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { heroContent } from 'kato8studios-site/src/components/Hero'
import { asset } from '../../utils/asset'
import { ABOUT_PATH, BASE, GAMES, GOFUNDME, LIVE_SITE, SOCIALS, gamePath, n2 } from './content'
import '../../styles/kato8-studios-deck.css'
import '../../styles/website-rebuild.css'

const DECK = '/assets/sandbox/kato8-studios/deck'

/**
 * Shared chrome for every page of the website rebuild experiment: the deck
 * top bar (brand, in-page section nav, `NN / total` counter, progress bar,
 * Site menu), the scroll tracking and reveal-on-scroll, and the footer.
 *
 * Props:
 *   nav      — [{ id, label }] for the in-page section nav (not the cover).
 *              The counter total is nav.length + 1.
 *   theme    — optional game theme class (t-usb / t-ll / t-bbcu) applied to
 *              the whole page, so its chrome and sections take on that
 *              game's palette.
 *   children — the page's <section id data-n data-label> elements; the
 *              first is the cover (data-n="01").
 */
export default function Shell({ nav, theme, children }) {
  const root = useRef(null)
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const isHome = pathname.replace(/\/$/, '') === BASE

  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('k8-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('.where-n')
    const bar = el.querySelector('.progress span')
    const navEl = el.querySelector('.sections')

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
        navEl.scrollTo({ left: link.offsetLeft - navEl.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' })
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
  }, [pathname])

  // Close the site menu on navigation, Escape, or a click outside it.
  useEffect(() => setMenuOpen(false), [pathname])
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

  const here = (path) => (pathname.replace(/\/$/, '') === path ? 'page' : undefined)

  return (
    <div className="k8-deck k8-web" ref={root}>
      <div className={`page${theme ? ` ${theme}` : ''}`}>
        <header className="topbar">
          {isHome ? (
            <a className="brand" href="#cover" aria-label="Back to the top">
              <img src={asset(`${DECK}/kato8-logo.webp`)} alt="" width="24" height="25" />
              <span>KATO.8 STUDIOS</span>
            </a>
          ) : (
            <Link className="brand" to={BASE} aria-label="Kato.8 Studios home">
              <img src={asset(`${DECK}/kato8-logo.webp`)} alt="" width="24" height="25" />
              <span>KATO.8 STUDIOS</span>
            </Link>
          )}
          <nav className="sections" aria-label="Sections">
            <ol>
              {nav.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>)}
            </ol>
          </nav>
          <span className="where" aria-hidden="true"><span className="where-n">01</span> / {n2(nav.length + 1)}</span>
          <div className={`site-menu${menuOpen ? ' open' : ''}`}>
            <button type="button" className="site-toggle" aria-label="Site menu" aria-expanded={menuOpen} aria-controls="k8w-site-links" onClick={() => setMenuOpen((o) => !o)}>
              <span className="site-toggle-label">Site</span>
              <i className="burger" aria-hidden="true"></i>
            </button>
            <div className="site-links" id="k8w-site-links" hidden={!menuOpen}>
              <p className="label">KATO.8 STUDIOS</p>
              <ul>
                <li><Link to={BASE} aria-current={here(BASE)}>Home</Link></li>
                {GAMES.map((g) => <li key={g.slug}><Link to={gamePath(g.slug)} aria-current={here(gamePath(g.slug))}>{g.title}</Link></li>)}
                <li><Link to={ABOUT_PATH} aria-current={here(ABOUT_PATH)}>About Us</Link></li>
                <li className="out"><a href={GOFUNDME} target="_blank" rel="noopener noreferrer">Support on GoFundMe <Arrow dir="out" /></a></li>
              </ul>
            </div>
          </div>
          <div className="progress" aria-hidden="true"><span></span></div>
        </header>

        <main>{children}</main>

        <footer className="foot mono">
          <img className="foot-mark" src={asset(heroContent.logo.src)} alt={heroContent.logo.alt} width="160" height="77" loading="lazy" />
          <nav className="foot-links" aria-label="Site">
            <Link to={BASE}>Home</Link>
            {GAMES.map((g) => <Link key={g.slug} to={gamePath(g.slug)}>{g.title}</Link>)}
            <Link to={ABOUT_PATH}>About Us</Link>
          </nav>
          <ul className="socials" aria-label="Social media links">
            {SOCIALS.map(([name, href, icon]) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name}>
                  <img src={asset(`/assets/img/social/${icon}.svg`)} alt="" width="20" height="20" />
                </a>
              </li>
            ))}
          </ul>
          <span>KATO.8 STUDIOS · <a href={LIVE_SITE}>KATO8STUDIOS.COM</a></span>
          <span className="dim">Sandbox experiment · website rebuild in the web-deck style</span>
        </footer>
      </div>
    </div>
  )
}

/** Section header: flavour line, kicker with the play marker, the point as an h2. */
export function Head({ kicker, children, aside, as: H = 'h2' }) {
  return (
    <header className="frame-head">
      {aside && <p className="frame-top mono">{aside}</p>}
      <p className="kicker"><i className="play" aria-hidden="true"></i>{kicker}</p>
      <H className="reveal">{children}</H>
    </header>
  )
}

/**
 * The web decks' gold arrow (Last Light's `.tri` marker), drawn in CSS so
 * iPhones don't swap it for an emoji the way they do →, ↗ and ↓.
 *   dir — 'right' (default, go on), 'down' (further down this page) or
 *         'out' (leaves the site, in place of ↗).
 */
export function Arrow({ dir = 'right' }) {
  return <i className={`arw arw-${dir}`} aria-hidden="true"></i>
}
