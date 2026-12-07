import { Link } from 'react-router-dom'
import { asset } from '../../utils/asset'
import Shell, { Arrow, Head } from './Shell'
import { ABOUT, BASE, GOFUNDME, GOFUNDME_WIDGET } from './content'

/**
 * Website rebuild experiment, About page (/website-rebuild/about-us): prod's
 * /about-us redone in the web-deck style, in the Kato.8 Studios identity.
 * Same four sections as prod (About Us, Why Kato.8?, the documentary, and
 * Support), with prod's copy (see content.js).
 */

const NAV = [
  { id: 'why', label: 'Why Kato.8?' },
  { id: 'documentary', label: 'Documentary' },
  { id: 'support', label: 'Support' },
]

const DOG = '/assets/img/kato-dog'

export default function AboutPage() {
  return (
    <Shell nav={NAV}>
      <section id="cover" className="cover" data-n="01" data-label={ABOUT.about.heading}>
        <div className="wrap cover-inner about-cover">
          <img className="cover-logo" src={asset('/assets/img/logo-no-mouth.png')} alt="Kato.8 Studios mascot" width="400" height="445" />
          <div>
            <p className="kicker"><i className="play" aria-hidden="true"></i>THE STUDIO</p>
            <h1 className="title">ABOUT<span>US</span></h1>
            <p className="tagline">{ABOUT.about.body}</p>
            <p className="scroll-cue mono dim" aria-hidden="true">SCROLL <Arrow dir="down" /></p>
          </div>
        </div>
      </section>

      <section id="why" data-n="02" data-label={ABOUT.whyKato8.heading}>
        <div className="wrap">
          <Head kicker="THE NAME" aside="ORIGIN · KATO + 8">{ABOUT.whyKato8.heading.replace('?', '')}<em>?</em></Head>
          <div className="cols-2 why-grid">
            <p className="lede reveal">{ABOUT.whyKato8.body}</p>
            <figure className="art dog reveal">
              <img
                src={asset(`${DOG}.jpg`)}
                srcSet={asset(`${DOG}-500.jpg 500w, ${DOG}-800.jpg 800w, ${DOG}-1080.jpg 1080w, ${DOG}.jpg 1132w`)}
                sizes="(max-width: 760px) 100vw, 560px"
                alt="Kato, the dog the studio is named after"
                loading="lazy"
              />
              <figcaption className="mono">KATO · THE STUDIO’S NAMESAKE</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section id="documentary" data-n="03" data-label="Documentary">
        <div className="wrap">
          <Head kicker="BEHIND THE SCENES" aside="EPISODE 01 · PRE-PRODUCTION">Making the studio, <em>episode one.</em></Head>
          <div className="video reveal">
            <iframe
              src={ABOUT.documentary.youtubeEmbedUrl}
              title={ABOUT.documentary.heading}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          <p className="foot-line mono">{ABOUT.documentary.heading.toUpperCase()}</p>
        </div>
      </section>

      <section id="support" data-n="04" data-label={ABOUT.support.heading}>
        <div className="wrap">
          <Head kicker="SUPPORT THE STUDIO" aside="GOFUNDME · COMMUNITY-BACKED">{ABOUT.support.heading.replace('Kato.8', '')}<em>Kato.8</em></Head>
          <div className="support-grid">
            <div>
              <p className="lede reveal">{ABOUT.support.body}</p>
              <div className="ctas">
                <a className="btn btn-primary" href={GOFUNDME} target="_blank" rel="noopener noreferrer">Support on GoFundMe <Arrow dir="out" /></a>
                <Link className="btn" to={BASE}>See our games <Arrow /></Link>
              </div>
            </div>
            <iframe className="gofundme reveal" src={GOFUNDME_WIDGET} title="Support Kato.8 Studios on GoFundMe" width="298" height="506" loading="lazy" />
          </div>
        </div>
      </section>
    </Shell>
  )
}
