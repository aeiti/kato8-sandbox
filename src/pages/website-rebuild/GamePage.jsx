import { Link, useParams } from 'react-router-dom'
import PlaytestSignupForm from 'kato8studios-site/src/components/PlaytestSignupForm'
import DiscordSignupForm from 'kato8studios-site/src/components/DiscordSignupForm'
import { asset } from '../../utils/asset'
import Shell, { Arrow, Head } from './Shell'
import { ABOUT_PATH, BASE, GAMES, LOOK, gamePath, gameplayFor, n2, storyFor } from './content'

/**
 * Website rebuild experiment, game page (/website-rebuild/games/:slug): prod's
 * /games/:slug redone in the web-deck style. The whole page takes on that
 * game's palette from the Kato.8 Studios deck (t-usb / t-ll / t-bbcu).
 *
 * Sections follow prod's GamePage: hero (logo, tagline, tags, Kickstarter),
 * Gameplay, Story with its image (dropped when the story only repeats the
 * gameplay copy, as Last Light's and Big Boss Cleanup's do), the playtest
 * and Discord sign-ups, then links on to the other games.
 *
 * The sign-up forms are prod's own components rendered WITHOUT an endpoint,
 * so submitting shows the success state and sends nothing. Prod's concept
 * art gallery is not here: its images are build-time variants that only
 * exist in external-site's own build.
 */
export default function GamePage() {
  const { slug } = useParams()
  const game = GAMES.find((g) => g.slug === slug)

  if (!game) {
    return (
      <Shell nav={[]}>
        <section id="cover" className="cover" data-n="01" data-label="Not found">
          <div className="wrap">
            <p className="kicker"><i className="play" aria-hidden="true"></i>404 · GAME NOT FOUND</p>
            <h1 className="title">NO SAVE<span>FILE</span></h1>
            <Link className="btn btn-primary" to={BASE}>Back to the studio <Arrow /></Link>
          </div>
        </section>
      </Shell>
    )
  }

  const look = LOOK[game.slug]
  const gameplay = gameplayFor(game)
  const story = storyFor(game)
  const showStory = story.length > 0 && story.join() !== gameplay.join()
  const storyImage = game.storyImage && game.storyImage.src !== game.pageLogo?.src && game.storyImage.src !== game.cardLogo?.src ? game.storyImage : null
  const others = GAMES.filter((g) => g.slug !== game.slug)
  // The story's first sentence becomes the section's headline; the rest of
  // its first paragraph leads the copy below.
  const [storyLead = '', ...storyRest] = (story[0] ?? '').split(/(?<=[.!?])\s+/)
  const storyCopy = [storyRest.join(' '), ...story.slice(1)].filter(Boolean)

  const nav = [
    { id: 'gameplay', label: 'Gameplay' },
    ...(showStory ? [{ id: 'story', label: 'Story' }] : []),
    { id: 'playtest', label: 'Playtest' },
    { id: 'more', label: 'More games' },
  ]
  let i = 1
  const next = () => n2(++i)

  return (
    <Shell nav={nav} theme={look.theme}>
      <section id="cover" className="cover game-cover" data-n="01" data-label={game.title}>
        <img className="cover-art" src={game.bgImage} alt="" />
        <div className="wrap">
          <p className="game-bar mono"><span>{look.file}</span><span className="hi">{look.flavour}</span></p>
          <h1 className="game-hero-title">
            <img className="game-hero-logo" src={game.cardLogo.src} alt={game.title} />
          </h1>
          <p className="tagline">{game.tagline}</p>
          {(game.comingSoon || game.categories?.length > 0) && (
            <ul className="chips mono">
              {game.comingSoon && <li className="soon">Coming soon</li>}
              {game.categories?.map((c) => <li key={c}>{c}</li>)}
            </ul>
          )}
          <div className="ctas">
            {game.kickstarterUrl && (
              <a className="btn btn-primary" href={game.kickstarterUrl} target="_blank" rel="noopener noreferrer">Back on Kickstarter <Arrow dir="out" /></a>
            )}
            <a className={`btn${game.kickstarterUrl ? '' : ' btn-primary'}`} href="#playtest">Join the playtest <Arrow dir="down" /></a>
          </div>
          <p className="scroll-cue mono dim" aria-hidden="true">SCROLL <Arrow dir="down" /></p>
        </div>
      </section>

      <section id="gameplay" data-n={next()} data-label="Gameplay">
        <div className="wrap">
          <Head kicker="GAMEPLAY" aside={`${game.title.toUpperCase()} · HOW IT PLAYS`}>{game.description}</Head>
          {/* With no separate Story section, its image moves up here. */}
          {!showStory && storyImage ? (
            <div className="story-grid">
              <div className="game-copy one">
                {gameplay.map((p) => <p className="reveal" key={p.slice(0, 32)}>{p}</p>)}
              </div>
              <figure className="art reveal"><img src={storyImage.src} alt={storyImage.alt} loading="lazy" /></figure>
            </div>
          ) : (
            <div className={`game-copy${gameplay.length < 3 ? ' one' : ''}`}>
              {gameplay.map((p) => <p className="reveal" key={p.slice(0, 32)}>{p}</p>)}
            </div>
          )}
        </div>
      </section>

      {showStory && (
        <section id="story" data-n={next()} data-label="Story">
          <div className="wrap">
            <Head kicker="STORY" aside={`${game.title.toUpperCase()} · THE WORLD`}>{storyLead}</Head>
            <div className={storyImage ? 'story-grid' : ''}>
              <div className="game-copy one">
                {storyCopy.map((p) => <p className="reveal" key={p.slice(0, 32)}>{p}</p>)}
              </div>
              {storyImage && (
                <figure className="art reveal"><img src={storyImage.src} alt={storyImage.alt} loading="lazy" /></figure>
              )}
            </div>
          </div>
        </section>
      )}

      <section id="playtest" data-n={next()} data-label="Playtest">
        <div className="wrap">
          <Head kicker="GET INVOLVED" aside="SIGN-UPS · PREVIEW, NOTHING IS SENT">Play it early. <em>Help us shape it.</em></Head>
          <div className="cols-2 forms">
            <div className="panel panel-accent reveal">
              <PlaytestSignupForm key={`playtest-${game.slug}`} source={`${game.slug}-rebuild`} gameTitle={game.title} />
            </div>
            <div className="panel reveal">
              <DiscordSignupForm key={`discord-${game.slug}`} source={`${game.slug}-rebuild`} gameTitle={game.title} />
            </div>
          </div>
        </div>
      </section>

      <section id="more" data-n={next()} data-label="More games">
        <div className="wrap">
          <Head kicker="MORE FROM KATO.8" aside="LIBRARY · KEEP PLAYING">Three games. <em>One studio.</em></Head>
          <div className="cols-3 cards">
            {others.map((g) => (
              <Link className={`card title-card ${LOOK[g.slug].card} reveal`} to={gamePath(g.slug)} key={g.slug}>
                <span className="card-logo"><img src={g.cardLogo.src} alt={g.cardLogo.alt ?? `${g.title} logo`} loading="lazy" /></span>
                <h3>{g.title}</h3>
                <p className="muted">{g.tagline}</p>
                <span className="card-go mono">GAME PAGE <Arrow /></span>
              </Link>
            ))}
            <Link className="card title-card c-studio reveal" to={ABOUT_PATH}>
              <span className="card-logo"><img src={asset("/assets/img/logo-no-mouth.png")} alt="" loading="lazy" /></span>
              <h3>About the studio</h3>
              <p className="muted">Who we are, and why Kato.8.</p>
              <span className="card-go mono">ABOUT US <Arrow /></span>
            </Link>
          </div>
        </div>
      </section>
    </Shell>
  )
}
