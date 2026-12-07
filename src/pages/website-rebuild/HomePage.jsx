import { Link } from 'react-router-dom'
import { heroContent } from 'kato8studios-site/src/components/Hero'
import { asset } from '../../utils/asset'
import Shell, { Arrow, Head } from './Shell'
import { ABOUT_PATH, GAMES, GOFUNDME, GOFUNDME_WIDGET, HOME_SUPPORT, LOOK, gamePath, gameplayFor, n2 } from './content'

/**
 * Website rebuild experiment, home page (/website-rebuild): the
 * kato8studios.com home page redone in the web-deck style
 * (kato8-decks/WEB-DECK-STYLE.md) with the Kato.8 Studios deck identity.
 * It is the entry point: the game pages and About page are reached from
 * here, through the Site menu, the game sections and the footer.
 *
 * Copy comes from prod (external-site's `heroContent` and `games`; see
 * content.js for the few strings copied by hand). Renders without the
 * sandbox Nav/Footer (see STANDALONE_PREFIXES in App.jsx).
 */

const DECK = '/assets/sandbox/kato8-studios/deck'

const NAV = [
  { id: 'games', label: 'Games' },
  ...GAMES.map((g) => ({ id: LOOK[g.slug].id, label: LOOK[g.slug].nav })),
  { id: 'support', label: 'Support' },
]

export default function HomePage() {
  return (
    <Shell nav={NAV}>
      <section id="cover" className="cover" data-n="01" data-label="Kato.8 Studios">
        <img className="cover-art" src={GAMES[0].bgImage} alt="" width="2673" height="891" />
        <div className="wrap cover-inner">
          <img className="cover-logo" src={asset(`${DECK}/kato8-logo.webp`)} alt="Kato.8 Studios logo: a pink octopus in a blue circle" width="640" height="663" />
          <div>
            <p className="kicker"><i className="play" aria-hidden="true"></i>INDIE GAME STUDIO · CALIFORNIA</p>
            <h1 className="title">KATO.8<span>STUDIOS</span></h1>
            <p className="tagline">{heroContent.tagline}</p>
            <p className="mono dim small cover-foot">{GAMES.map((g) => g.title.toUpperCase()).join(' · ')}</p>
            <p className="scroll-cue mono dim" aria-hidden="true">SCROLL <Arrow dir="down" /></p>
          </div>
        </div>
      </section>

      <section id="games" data-n="02" data-label="Our Games">
        <div className="wrap">
          <Head kicker="OUR GAMES" aside={`LIBRARY · ${GAMES.length} TITLES IN DEVELOPMENT`}>Modern games, <em>retro-inspired.</em></Head>
          <div className="cols-3 cards">
            {GAMES.map((g) => (
              <Link className={`card title-card ${LOOK[g.slug].card} reveal`} to={gamePath(g.slug)} key={g.slug}>
                <span className="card-logo"><img src={g.cardLogo.src} alt={g.cardLogo.alt ?? `${g.title} logo`} loading="lazy" /></span>
                <h3>{g.title}</h3>
                <p className="muted">{g.tagline}</p>
                <span className="card-go mono">GAME PAGE <Arrow /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {GAMES.map((g, i) => {
        const look = LOOK[g.slug]
        return (
          <section id={look.id} className={`game ${look.theme}`} data-n={n2(i + 3)} data-label={g.title} key={g.slug}>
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
                    <Link className="btn btn-primary" to={gamePath(g.slug)}>Game page <Arrow /></Link>
                    {g.kickstarterUrl && (
                      <a className="btn" href={g.kickstarterUrl} target="_blank" rel="noopener noreferrer">Back on Kickstarter <Arrow dir="out" /></a>
                    )}
                  </div>
                </div>
              </div>
              <div className="game-copy">
                {gameplayFor(g).map((p) => <p className="reveal" key={p.slice(0, 32)}>{p}</p>)}
              </div>
            </div>
          </section>
        )
      })}

      <section id="support" data-n={n2(GAMES.length + 3)} data-label="Support">
        <div className="wrap">
          <Head kicker="SUPPORT THE STUDIO" aside="GOFUNDME · COMMUNITY-BACKED">Help us build <em>something special.</em></Head>
          <div className="support-grid">
            <div>
              <p className="lede reveal">{HOME_SUPPORT}</p>
              <div className="ctas">
                <a className="btn btn-primary" href={GOFUNDME} target="_blank" rel="noopener noreferrer">Support on GoFundMe <Arrow dir="out" /></a>
                <Link className="btn" to={ABOUT_PATH}>About the studio <Arrow /></Link>
              </div>
            </div>
            <iframe className="gofundme reveal" src={GOFUNDME_WIDGET} title="Support Kato.8 Studios on GoFundMe" width="298" height="506" loading="lazy" />
          </div>
        </div>
      </section>
    </Shell>
  )
}
