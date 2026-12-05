import { useEffect, useRef } from 'react'
import { asset } from '../utils/asset'
import '../styles/kato8-studios-deck.css'

/**
 * Kato.8 Studios web deck: the studio-level investor deck (all three
 * flagship titles plus the crowdfunding and Blind Sight lines) rebuilt as
 * one continuous scrolling page, with a sticky section nav that follows the
 * reader, a progress line, and fade-ins as content scrolls into view.
 *
 * DESIGN PREVIEW ONLY. This repo and its Pages site are public, so every
 * financial figure (the ask, budgets, use of funds and their percentage
 * splits, prices, net per unit, break-even units, rev-share terms and
 * investor returns) is a placeholder (X's). The real deck is served
 * privately through the pitch-decks Worker from the private kato8-decks
 * repo; never paste its numbers here.
 *
 * Renders without the main-site Nav/Footer (see STANDALONE_ROUTES in
 * App.jsx): the deck has its own top bar.
 */

const DIR = '/assets/sandbox/kato8-studios/deck'

const TITLES = [
  { id: 'usb', kind: 'ACTION PLATFORMER', name: 'Universal Serial Blade', genre: '2D action platformer', engine: 'Unity 2D', team: '16 roles' },
  { id: 'll', kind: 'TOP-DOWN SURVIVAL', name: 'Last Light', genre: 'Endless top-down survival', engine: 'Unity', team: '7 roles' },
  { id: 'bbcu', kind: 'FIRST-PERSON RESTORATION', name: 'Big Boss Cleanup', genre: '3D restoration sim', engine: 'Unreal 5', team: '8 roles' },
]

const SCENARIOS = [
  ['Conservative', '8K / 10K / 12K', '$XXX,XXX', '$XXX,XXX', '$XX,XXX'],
  ['Moderate', '15K / 18K / 20K', '$X,XXX,XXX', '$XXX,XXX', '$XXX,XXX'],
  ['Realistic', '20K / 25K / 30K', '$X,XXX,XXX', '$XXX,XXX', '$XXX,XXX'],
  ['Strong', '40K / 50K / 60K', '$X,XXX,XXX', '$X,XXX,XXX', '$XXX,XXX'],
  ['Optimistic', '60K / 75K / 100K', '$X,XXX,XXX', '$X,XXX,XXX', '$XXX,XXX'],
]

const MILESTONES = [
  ['M1', 'MONTHS 1–3', 'Core Systems Build', 'Engine integration, core loops locked, pipelines live', 'now'],
  ['M2', 'MONTHS 4–6', 'Content Production', 'First half playable, final art production begins', 'now'],
  ['M3', 'MONTHS 7–9', 'Content Completion', 'All levels alpha-quality, no placeholder assets'],
  ['M4', 'MONTHS 10–12', 'Alpha & Integration', 'Full QA pass, zero P0 bugs, Steam pages live'],
  ['M5', 'MONTHS 13–15', 'Beta, QA & Polish', 'External beta, trailers, review keys shipped'],
  ['M6', 'MONTHS 16–18', 'Gold & Launch', 'Steam cert, launch, rev-share payments begin'],
]

function Head({ kicker, children, aside }) {
  return (
    <header className="frame-head">
      {aside && <p className="frame-top mono">{aside}</p>}
      <p className="kicker"><i className="play" aria-hidden="true"></i>{kicker}</p>
      <h2 className="reveal">{children}</h2>
    </header>
  )
}

function Specs({ title }) {
  return (
    <dl className="specs mono">
      <div><dt>ENGINE</dt><dd>{title.engine}</dd></div>
      <div><dt>TEAM</dt><dd>{title.team}</dd></div>
      <div><dt>PRICE</dt><dd>$XX.XX</dd></div>
      <div><dt>18-MO BUILD</dt><dd className="accent">$XXX,XXX</dd></div>
      <div><dt>BREAK-EVEN</dt><dd className="accent">~XX,XXX units</dd></div>
    </dl>
  )
}

export default function Kato8StudiosDeckPage() {
  const root = useRef(null)
  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('k8-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('#k8-where-n')
    const bar = el.querySelector('#k8-progress')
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

    // Fade-ins (and the horde / HP bars filling up).
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    el.querySelectorAll('.reveal, .gauge').forEach((n) => io.observe(n))

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
      io.disconnect()
      html.classList.remove('k8-deck-page')
    }
  }, [])

  return (
    <div className="k8-deck" ref={root}>
      <header className="topbar">
        <a className="brand" href="#cover" aria-label="Back to the top">
          <img src={asset(`${DIR}/kato8-logo.webp`)} alt="" width="24" height="25" />
          <span>KATO.8 STUDIOS</span>
        </a>
        <nav className="sections" aria-label="Sections">
          <ol>
            <li><a href="#studio">Studio</a></li>
            <li><a href="#thesis">Thesis</a></li>
            <li><a href="#portfolio">Portfolio</a></li>
            <li><a href="#usb">USB</a></li>
            <li><a href="#last-light">Last Light</a></li>
            <li><a href="#bbcu">Big Boss Cleanup</a></li>
            <li><a href="#craft">Craft</a></li>
            <li><a href="#traction">Traction</a></li>
            <li><a href="#costs">Costs</a></li>
            <li><a href="#numbers">Numbers</a></li>
            <li><a href="#break-even">Break-even</a></li>
            <li><a href="#returns">Returns</a></li>
            <li><a href="#roadmap">Roadmap</a></li>
            <li><a href="#crowdfunding">Crowdfunding</a></li>
            <li><a href="#blind-sight">Blind Sight</a></li>
            <li><a href="#ask">The Ask</a></li>
          </ol>
        </nav>
        <span className="where" aria-hidden="true"><span id="k8-where-n">01</span> / 17</span>
        <div className="progress" aria-hidden="true"><span id="k8-progress"></span></div>
      </header>

      <main>

      <section id="cover" className="cover" data-n="01" data-label="Kato.8 Studios">
        <div className="wrap cover-inner">
          <img className="cover-logo" src={asset(`${DIR}/kato8-logo.webp`)} alt="Kato.8 Studios logo: a pink octopus in a blue circle" width="640" height="663" />
          <div>
            <p className="kicker"><i className="play" aria-hidden="true"></i>INVESTOR PRESENTATION · AUGUST 2026</p>
            <h1 className="title">KATO.8<span>STUDIOS</span></h1>
            <p className="tagline">Three games. One studio.<br /><em>One investment, three ways to win.</em></p>
            <p className="lede">Modern indie games with retro-inspired aesthetics and emotional storytelling. Universal Serial Blade · Last Light · Big Boss Cleanup.</p>
            <p className="mono dim small cover-foot">KATO8STUDIOS.COM · CALIFORNIA LLC</p>
            <p className="scroll-cue mono dim" aria-hidden="true">SCROLL ↓</p>
          </div>
        </div>
      </section>

      <section id="studio" data-n="02" data-label="The Studio">
        <div className="wrap">
          <Head kicker="WHO WE ARE" aside="THE STUDIO · AT A GLANCE">A California indie studio with <em>three titles already past pre-production.</em></Head>
          <div className="cols-4 tiles">
            <div className="tile reveal"><span className="label">ACTIVE TITLES</span><strong>3</strong><p>All in simultaneous development</p></div>
            <div className="tile reveal"><span className="label">TEAM</span><strong>~37</strong><p>Across 37 roles incl. studio leadership</p></div>
            <div className="tile reveal"><span className="label">BUILD WINDOW</span><strong>18 MO</strong><p>Per title, running in parallel</p></div>
            <div className="tile reveal"><span className="label">PLATFORM</span><strong>PC · STEAM</strong><p>Console ports post-launch</p></div>
          </div>
          <div className="cols-2">
            <div className="reveal">
              <h3 className="label pink">ALREADY DONE — NOT A CONCEPT PITCH</h3>
              <ul className="ticks">
                <li>CA LLC filed, bank and accounting live</li>
                <li>Domain, dev tools, and pipelines in place</li>
                <li>Pre-production complete on all three titles</li>
                <li>Vertical slice / playable demo complete on all three</li>
              </ul>
            </div>
            <div className="panel panel-blue reveal">
              <h3 className="label">STRUCTURE</h3>
              <p><strong>Rev-share core team.</strong> Most of the roster is compensated on revenue share rather than salary, so the studio carries almost no cash burn until it is funded. Salary figures in this deck are market-rate equivalents used for budgeting, not payroll commitments.</p>
            </div>
          </div>
          <p className="foot-line mono">STATUS · ACTIVE — IN PRODUCTION</p>
        </div>
      </section>

      <section id="thesis" data-n="03" data-label="The Thesis">
        <div className="wrap">
          <Head kicker="WHY THREE" aside="THE THESIS · A PORTFOLIO POSITION">One title is a single position. <em>Three titles are a portfolio.</em></Head>
          <p className="lede wide reveal">The same capital deployed across three independent titles — different genres, different teams, different audiences — returns from three revenue streams instead of one. Each launch compounds the next: shared audience, shared press relationships, and a studio brand that grows with every release.</p>
          <div className="table-wrap reveal">
            <table className="data versus">
              <thead><tr><th>The same capital, deployed two ways</th><th className="r">Single title</th><th className="r pink">Kato.8 — three titles</th></tr></thead>
              <tbody>
                <tr><td>Revenue streams</td><td className="r dim2">One title earning</td><td className="r pink">Three titles earning</td></tr>
                <tr><td>Audience reach</td><td className="r dim2">One genre, one audience</td><td className="r pink">Three genres, three audiences</td></tr>
                <tr><td>Steam discoverability</td><td className="r dim2">One algorithm event</td><td className="r pink">Three algorithm events</td></tr>
                <tr><td>Press coverage</td><td className="r dim2">One PR window</td><td className="r pink">Three separate PR cycles</td></tr>
                <tr><td>Long-tail revenue</td><td className="r dim2">One update stream</td><td className="r pink">Three independent update streams</td></tr>
                <tr><td>Investor rev-share</td><td className="r dim2">XX% of one title</td><td className="r pink">XX% of each of three titles</td></tr>
              </tbody>
            </table>
          </div>
          <p className="foot-line mono">THESIS · THREE REVENUE STREAMS FROM ONE INVESTMENT</p>
        </div>
      </section>

      <section id="portfolio" data-n="04" data-label="The Portfolio">
        <div className="wrap">
          <Head kicker="WHAT WE ARE BUILDING" aside="THE PORTFOLIO · THREE TITLES">Three genres. Three audiences. <em>One studio standard.</em></Head>
          <div className="cols-3 cards">
            {TITLES.map((t) => (
              <a className={`card c-${t.id} reveal`} href={`#${t.id === 'll' ? 'last-light' : t.id}`} key={t.id}>
                <span className="label">{t.kind}</span>
                <h3>{t.name}</h3>
                <dl>
                  <div><dt>Genre</dt><dd>{t.genre}</dd></div>
                  <div><dt>Engine</dt><dd>{t.engine}</dd></div>
                  <div><dt>Team</dt><dd>{t.team}</dd></div>
                  <div><dt>Price</dt><dd>$XX.XX</dd></div>
                  <div><dt>Build</dt><dd className="pink">$XXX,XXX</dd></div>
                </dl>
              </a>
            ))}
          </div>
          <p className="callout reveal"><strong>What they share:</strong> retro-inspired craft, premium one-time pricing, no live service, no lootboxes, and a playable demo already built.</p>
          <p className="foot-line mono">PORTFOLIO · PC / STEAM · PREMIUM ONE-TIME PURCHASE</p>
        </div>
      </section>

      <section id="usb" className="game t-usb" data-n="05" data-label="Universal Serial Blade">
        <div className="wrap">
          <header className="game-bar mono"><span>KATO.8 // UNIVERSAL SERIAL BLADE</span><span className="hi">[ PLUG. AND. SLAY. ]</span></header>
          <div className="cols-2 game-intro">
            <figure className="art reveal">
              <img src={asset(`${DIR}/usb-key-art.webp`)} alt="Universal Serial Blade key art: Lance kneels in a ruined, purple-lit city under the USB logo" loading="lazy" width="800" height="450" />
            </figure>
            <div>
              <p className="kicker hi"><i className="play" aria-hidden="true"></i>AN UNAPOLOGETICALLY HUMAN ACTION PLATFORMER</p>
              <h2 className="game-title reveal">Universal<br /><span className="accent">Serial Blade</span></h2>
              <p className="lede reveal">A 2D action-platformer built around one blade, infinite combos, and enemies that fight back the moment you get greedy. You play Lance — cast out by the techno-cult that raised him, now fighting for a resistance that does not fully trust him.</p>
            </div>
          </div>
          <ol className="cols-3 feats">
            <li className="panel reveal"><span className="label hi">01 · FEEL</span><p>Frame-perfect action. Run, jump, dash, wall-kick, with audio and visual response inside a single frame at 60fps.</p></li>
            <li className="panel reveal"><span className="label hi">02 · JUGGLE &amp; BURST</span><p>Freeform combos. Enemies juggle ground to sky — but push too far and they burst, stunning Lance.</p></li>
            <li className="panel reveal"><span className="label hi">03 · STAGE CRAFT</span><p>Hand-built levels. Every screen authored, every hazard signposted. No procedural generation.</p></li>
          </ol>
          <Specs title={TITLES[0]} />
          <p className="foot-line mono">TONE · COLLAPSED AMERICANA · FRAME-BY-FRAME ANIMATION</p>
        </div>
      </section>

      <section id="last-light" className="game t-ll" data-n="06" data-label="Last Light">
        <div className="wrap">
          <header className="game-bar mono"><span><i className="lamp" aria-hidden="true"></i>KATO.8 // LAST LIGHT</span><span>POSITIONING · HARVEST MOON × PROJECT ZOMBOID</span></header>
          <div className="cols-2 game-intro">
            <div>
              <p className="kicker accent"><i className="play" aria-hidden="true"></i>YOU DON’T WIN. YOU LAST.</p>
              <h2 className="game-title ll-title reveal">LAST LIGHT</h2>
              <p className="subline reveal">An endless survival game about restraint.</p>
              <p className="lede reveal">A top-down survival game where every decision compounds. Melee keeps you alive; guns make tomorrow worse; farming buys time, not safety. The horde never stops growing — you are only choosing how fast.</p>
            </div>
            <figure className="art reveal">
              <img src={asset(`${DIR}/last-light-lantern.webp`)} alt="Last Light key art: a lantern glowing beside a skull in the dark" loading="lazy" width="1400" height="844" />
            </figure>
          </div>
          <div className="gauge" aria-label="Horde pressure: critical">
            <div className="gauge-top mono"><span className="dim">HORDE PRESSURE</span><span className="accent">CRITICAL ▲</span></div>
            <div className="gauge-bar"><span></span></div>
          </div>
          <ol className="cols-3 feats">
            <li className="reveal"><span className="label accent">ONE METER</span><p>A single visible horde-pressure meter turns every action into a dilemma. Fire a gun, expand the farm, or simply wait — all of it costs.</p></li>
            <li className="reveal"><span className="label accent">ONE ENEMY TYPE</span><p>No special infected, no scripted bosses, no waves. One number, one zombie, and the math you do in your head.</p></li>
            <li className="reveal"><span className="label accent">ENDLESS BY DESIGN</span><p>No final cycle. Replay is the product — legible enough to stream, tunable without new content.</p></li>
          </ol>
          <Specs title={TITLES[1]} />
          <p className="foot-line mono">KATO.8 // TITLE ONE</p>
        </div>
      </section>

      <section id="bbcu" className="game t-bbcu" data-n="07" data-label="Big Boss Cleanup">
        <div className="wrap">
          <header className="game-bar mono"><span>KATO.8 // BIG BOSS CLEANUP</span><span className="hi">PLAYER 1 · ROUND 1 · FIGHT</span></header>
          <p className="kicker hi"><i className="play" aria-hidden="true"></i>YOU VS THE MESS</p>
          <h2 className="game-title reveal accent">BIG BOSS CLEANUP</h2>
          <p className="subline reveal">Restore the arena after the championship fight.</p>
          <div className="cols-2 game-intro bbcu-grid">
            <figure className="art reveal">
              <img src={asset(`${DIR}/bbcu-bathhouse.webp`)} alt="Big Boss Cleanup concept art: the Champion’s Rest, a sumo bathhouse arena with teal pools and a dohyo ring" loading="lazy" width="1600" height="551" />
              <figcaption className="mono">CONCEPT · THE CHAMPION’S REST — SUMO BATHHOUSE</figcaption>
            </figure>
            <ul className="feats-stack">
              <li className="reveal"><span className="label accent">STAGES, NOT LEVELS</span><p>Iconic combat arenas players already love — sumo bathhouses to neon street-fighter alleys. 10–12 at launch.</p></li>
              <li className="reveal"><span className="label accent">RESTORE, DON’T RESET</span><p>Repair the broken thing and let the scar show. Glowing weld-lines are part of the trophy, not hidden.</p></li>
              <li className="reveal"><span className="label accent">PROVEN CATEGORY</span><p>PowerWash Simulator proved cleaning sells. Nobody has given the genre a stage worth fighting on.</p></li>
            </ul>
          </div>
          <div className="gauge hp" aria-label="HP: full">
            <span className="mono">HP</span>
            <div className="gauge-bar"><span></span></div>
            <span className="mono hi">100/100</span>
          </div>
          <Specs title={TITLES[2]} />
          <p className="foot-line mono">MODEL · PREMIUM + STAGE PACK DLC</p>
        </div>
      </section>

      <section id="craft" data-n="08" data-label="The Craft">
        <div className="wrap">
          <Head kicker="RETRO-INSPIRED, MODERN-BUILT" aside="THE CRAFT · WHAT UNITES THEM">We build games that feel like they came from a cartridge <em>and run like they didn’t.</em></Head>
          <div className="cols-3">
            <div className="panel reveal"><h3 className="label">RETRO-INSPIRED AESTHETICS</h3><p>Pixel art, frame-by-frame animation, hand-painted backgrounds, arcade-coded UI. The look is deliberate craft, not nostalgia cosplay — and it keeps content cost per hour of player retention low.</p></div>
            <div className="panel reveal"><h3 className="label">EMOTIONAL STORYTELLING</h3><p>A man losing his humanity to his own augments. A base you defend through one more night. An arena somebody has to put back together. Every title is built around a feeling, not a feature list.</p></div>
            <div className="panel reveal"><h3 className="label">SYSTEMS OVER CONTENT TREADMILLS</h3><p>One meter. One blade. One arena. Each game is anchored to a single legible system that is tunable without shipping new content — cheap to extend, easy to stream, hard to exhaust.</p></div>
          </div>
          <div className="reveal">
            <h3 className="label pink">AND WHAT WE DELIBERATELY DO NOT DO</h3>
            <ul className="nots">
              <li>No live service or battle passes</li>
              <li>No microtransactions on gameplay</li>
              <li>No NFTs, blockchain, or crypto</li>
              <li>No lootboxes or pay-to-progress</li>
            </ul>
          </div>
          <p className="foot-line mono">PREMIUM ONE-TIME PURCHASE · PLAYER-FIRST</p>
        </div>
      </section>

      <section id="traction" data-n="09" data-label="Traction">
        <div className="wrap">
          <Head kicker="WHAT WE ARE DOING NOW" aside="TRACTION · BUILDING THE AUDIENCE">We are building the audience <em>before the store pages go live.</em></Head>
          <div className="cols-4 tiles">
            <div className="tile reveal"><span className="label">SOCIAL PRESENCE</span><strong className="sm">THREE POSTS A WEEK</strong><p>Studio updates, development breakdowns, and craft tips across our channels. A consistent cadence that builds a following and converts into wishlists long before launch.</p></div>
            <div className="tile reveal"><span className="label">CUSTOM MERCH</span><strong className="sm">DESIGNED IN-HOUSE</strong><p>Custom merchandise designed by the studio for giveaways — physical pieces that put Kato.8 in players’ hands at events and online.</p></div>
            <div className="tile reveal"><span className="label">CONVENTIONS</span><strong className="sm">GDC · PAX · SLICE</strong><p>We attend the industry events where press, platform partners, and players are in the same room. Face time that turns into coverage and relationships.</p></div>
            <div className="tile reveal"><span className="label">CREATOR PARTNERSHIPS</span><strong className="sm">STREAMERS &amp; INFLUENCERS</strong><p>Already established connections with large-name creators. We supply merch and early builds to creators whose audiences already play in our genres.</p></div>
          </div>
          <p className="callout reveal"><strong>Why it matters:</strong> wishlist volume at launch drives Steam visibility, and visibility drives the first week that every indie release is judged on. That work starts now, not at ship.</p>
          <p className="foot-line mono">MARKETING · ALWAYS-ON, PRE-LAUNCH</p>
        </div>
      </section>

      <section id="costs" data-n="10" data-label="Studio Costs">
        <div className="wrap">
          <Head kicker="RUNNING THE STUDIO FOR 18 MONTHS" aside="STUDIO COSTS · FULL 18-MONTH BUILD">Nearly nine in ten dollars <em>goes to the people making the games.</em></Head>
          <div className="split">
            <div className="table-wrap reveal">
              <h3 className="label">18-MONTH OPERATING COST BY CATEGORY — ALL THREE TITLES</h3>
              <table className="data money">
                <thead><tr><th>Category</th><th className="num">18 months</th><th className="num">Share</th></tr></thead>
                <tbody>
                  <tr><td>Personnel — all teams</td><td className="num">$X,XXX,XXX</td><td className="num">XX.X%</td></tr>
                  <tr><td>Marketing (XX% of team cost)</td><td className="num">$XXX,XXX</td><td className="num">X.X%</td></tr>
                  <tr><td>Software &amp; tools</td><td className="num">$XX,XXX</td><td className="num">X.X%</td></tr>
                  <tr><td>Production — QA, freelance</td><td className="num">$XX,XXX</td><td className="num">X.X%</td></tr>
                  <tr><td>Legal &amp; admin — CPA, LLC</td><td className="num">$X,XXX</td><td className="num">X.X%</td></tr>
                </tbody>
                <tfoot><tr><td>Total — 18 months</td><td className="num">$X,XXX,XXX</td><td className="num">XXX%</td></tr></tfoot>
              </table>
              <p className="small muted">All three titles complete in 18 months of simultaneous development. Non-personnel overhead is $XXX,XXX — XX.X% of the total.</p>
            </div>
            <div className="side">
              <div className="tile tile-pink reveal"><span className="label">MONTHLY BURN — ALL 3</span><strong className="pink">$XXX,XXX</strong><p>Steady across all 18 months of the build</p></div>
              <div className="tile reveal"><span className="label">BUILD WINDOW</span><strong>18 MONTHS</strong><p>All three titles shipped, running in parallel</p></div>
              <div className="tile reveal"><span className="label">PERSONNEL RATIO</span><strong>XX.X%</strong><p>Of total investment; the rest is tooling</p></div>
            </div>
          </div>
          <p className="foot-line mono">18-MONTH BUILD · $X,XXX,XXX · XX.X% TO PEOPLE</p>
        </div>
      </section>

      <section id="numbers" data-n="11" data-label="The Numbers">
        <div className="wrap">
          <Head kicker="FULL FINANCIAL SUMMARY" aside="THE NUMBERS · INVESTMENT REQUIRED">Where every dollar goes, <em>by category.</em></Head>
          <div className="split stack">
            <div className="table-wrap reveal">
              <table className="data money summary">
                <thead><tr><th>Category</th><th className="num">12 <span className="long">months</span><span className="short">mo</span></th><th className="num">15 <span className="long">months</span><span className="short">mo</span></th><th className="num">18 <span className="long">months</span><span className="short">mo</span></th></tr></thead>
                <tbody>
                  <tr className="group"><td colSpan="4">Personnel</td></tr>
                  <tr><td>Last Light — team</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Big Boss Cleanup — team</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Universal Serial Blade — team</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Studio-wide roles</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr className="sub"><td>Personnel subtotal</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td></tr>
                  <tr className="group"><td colSpan="4">Overhead</td></tr>
                  <tr><td>Marketing — XX% of team cost</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Software &amp; tools</td><td className="num">$XX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XX,XXX</td></tr>
                  <tr><td>Production — QA, freelance</td><td className="num">$XX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XX,XXX</td></tr>
                  <tr><td>Legal &amp; admin — CPA, LLC</td><td className="num">$X,XXX</td><td className="num">$X,XXX</td><td className="num">$X,XXX</td></tr>
                  <tr className="sub"><td>Overhead subtotal</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                </tbody>
                <tfoot><tr><td>Total investment</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td></tr></tfoot>
              </table>
            </div>
            <div className="side">
              <div className="tile tile-pink reveal"><span className="label">THE ASK</span><strong className="pink big">$X.XXM</strong><p>Full 18-month build — all three titles shipped. Shorter columns show partial-runway coverage.</p></div>
              <div className="tile reveal"><span className="label">MONTHLY BURN</span><strong>$XXX,XXX</strong><p>Steady across all 18 months</p></div>
              <div className="tile reveal"><span className="label">PERSONNEL</span><strong>XX.X%</strong><p>Of every dollar invested</p></div>
            </div>
          </div>
          <p className="foot-line mono">SOURCE · STUDIO INVESTOR BUDGET</p>
        </div>
      </section>

      <section id="break-even" data-n="12" data-label="Break-even">
        <div className="wrap">
          <Head kicker="THE RECOUP MATH" aside="BREAK-EVEN · WHAT IT TAKES TO RECOUP">Modest indie volumes, <em>earned across three titles.</em></Head>
          <div className="split">
            <div className="table-wrap reveal">
              <h3 className="label">BREAK-EVEN BY TITLE — AT LAUNCH PRICE, 18-MONTH BUILD</h3>
              <table className="data money be">
                <thead><tr><th>Title</th><th className="num">Price</th><th className="num">Net / unit</th><th className="num">B/E <span className="long">— title only</span><span className="short">title</span></th><th className="num">B/E <span className="long">— fully loaded</span><span className="short">loaded</span></th></tr></thead>
                <tbody>
                  <tr><td>Last Light</td><td className="num">$XX.XX</td><td className="num">$XX.XX</td><td className="num">XX,XXX</td><td className="num">XX,XXX</td></tr>
                  <tr><td>Big Boss Cleanup</td><td className="num">$XX.XX</td><td className="num">$XX.XX</td><td className="num">XX,XXX</td><td className="num">XX,XXX</td></tr>
                  <tr><td>Universal Serial Blade</td><td className="num">$XX.XX</td><td className="num">$XX.XX</td><td className="num">XX,XXX</td><td className="num">XX,XXX</td></tr>
                </tbody>
                <tfoot><tr><td>Combined</td><td className="num">—</td><td className="num">—</td><td className="num">XXX,XXX</td><td className="num">XXX,XXX</td></tr></tfoot>
              </table>
              <p className="small muted">Net per unit is price after the 30% Steam cut and the XX% investor rev-share. “Fully loaded” adds each title’s pro-rata share of studio operations. Three titles contribute to recoup, and each one keeps earning after it clears.</p>
            </div>
            <div className="side">
              <div className="tile tile-blue reveal"><span className="label">COMBINED B/E</span><strong className="blue big">XXXK</strong><p>units across three titles to recoup the full 18-month build — roughly XXK each.</p></div>
            </div>
          </div>
          <div className="reveal">
            <h3 className="label">FOR CONTEXT — STEAM REVIEW COUNTS IN THESE CATEGORIES</h3>
            <ul className="comps">
              <li><strong>230K+</strong><span>Project Zomboid</span></li>
              <li><strong>770K+</strong><span>Stardew Valley</span></li>
              <li><strong>240K+</strong><span>Don’t Starve</span></li>
              <li><strong>100K+</strong><span>PowerWash Sim</span></li>
              <li><strong>55K+</strong><span>They Are Billions</span></li>
            </ul>
          </div>
          <p className="foot-line mono">REVIEW COUNTS AS A DIRECTIONAL INDICATOR OF CATEGORY DEMAND</p>
        </div>
      </section>

      <section id="returns" data-n="13" data-label="Returns">
        <div className="wrap">
          <Head kicker="WHAT THE INVESTOR EARNS" aside="RETURNS · INVESTOR REV-SHARE">XX% of net revenue on all three titles, <em>in perpetuity.</em></Head>
          <div className="table-wrap reveal">
            <h3 className="label">ANNUAL INVESTOR EARNINGS BY SALES SCENARIO</h3>
            <table className="data money scen">
              <thead><tr><th>Scenario</th><th className="num">Units <span className="long">(USB / LL / BBCU)</span></th><th className="num">Combined gross</th><th className="num">Studio net</th><th className="num">Investor earns</th></tr></thead>
              <tbody>
                {SCENARIOS.map(([name, units, gross, net, earns]) => (
                  <tr key={name}><td>{name}</td><td className="num units">{units}</td><td className="num">{gross}</td><td className="num">{net}</td><td className="num">{earns}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><td>Breakout</td><td className="num units">120K / 150K / 200K</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td><td className="num">$X,XXX,XXX</td></tr></tfoot>
            </table>
          </div>
          <div className="split">
            <p className="lede reveal">Investor earnings are XX% of revenue after the 30% Steam cut, summed across all three titles and paid for the life of the games. Rev-share begins at each title’s launch, so returns stack as titles ship rather than waiting on a single release.</p>
            <div className="side">
              <div className="tile tile-pink reveal"><span className="label">REALISTIC CASE</span><strong className="pink">$XXX,XXX / yr</strong></div>
            </div>
          </div>
          <p className="foot-line mono">REV-SHARE · XX% PER TITLE · IN PERPETUITY</p>
        </div>
      </section>

      <section id="roadmap" data-n="14" data-label="Roadmap">
        <div className="wrap">
          <Head kicker="HOW THE BUILD RUNS" aside="ROADMAP · SIX MILESTONES × THREE MONTHS">An 18-month schedule, <em>gated every quarter.</em></Head>
          <ol className="timeline">
            {MILESTONES.map(([m, when, name, what, state]) => (
              <li className={`reveal${state ? ` ${state}` : ''}`} key={m}>
                <span className="label">{m} · {when}</span>
                <strong>{name}</strong>
                <p>{what}</p>
              </li>
            ))}
          </ol>
          <div className="panel panel-pink reveal">
            <h3 className="label pink">WHERE WE ARE TODAY</h3>
            <p>Pre-production and playable demos are complete on all three titles. Milestones M1 and M2 are underway — the funded work starts at content completion, not at a blank page. Every milestone carries a written quality gate and exit criteria before budget releases to the next.</p>
          </div>
          <p className="foot-line mono">ALL THREE TITLES IN SIMULTANEOUS DEVELOPMENT</p>
        </div>
      </section>

      <section id="crowdfunding" data-n="15" data-label="Crowdfunding">
        <div className="wrap">
          <Head kicker="BEYOND THE PORTFOLIO" aside="CROWDFUNDING · PLAYER-BACKED TITLES">Crowdfunding games, <em>launched and in production.</em></Head>
          <div className="cols-4 tiles">
            <div className="tile reveal"><span className="label">ALREADY LAUNCHED</span><strong className="sm">LIVE &amp; READY TO PROMOTE</strong><p>Crowdfunding titles are already released and playable — each one is ready for a promotion push to grow its player base.</p></div>
            <div className="tile reveal"><span className="label">IN DEVELOPMENT</span><strong className="sm">MORE IN PRODUCTION</strong><p>Further crowdfunding titles are in active development, built by the studio-level crowdfunding team alongside the three flagship games.</p></div>
            <div className="tile reveal"><span className="label">PLAYER-BACKED</span><strong className="sm">FUNDED BY BACKERS</strong><p>Every campaign is backed directly by players, so a community is invested in each game before it ships.</p></div>
            <div className="tile reveal"><span className="label">STUDIO FLYWHEEL</span><strong className="sm">AUDIENCE FOR THE FLAGSHIPS</strong><p>Every launch adds players, followers and press touchpoints that carry into the release of the three flagship titles.</p></div>
          </div>
          <p className="callout reveal"><strong>Why it matters:</strong> a launched game needs reach, not more development. Promotion spend on these titles goes straight to growing players and revenue.</p>
          <p className="foot-line mono">REVENUE · CROWDFUNDING TITLES</p>
        </div>
      </section>

      <section id="blind-sight" data-n="16" data-label="Blind Sight">
        <div className="wrap">
          <Head kicker="IN-GAME ADVERTISING" aside="BLIND SIGHT · AD SPACE + PRODUCT PLACEMENT">Blind Sight is friendslop <em>built to go viral.</em></Head>
          <div className="cols-4 tiles">
            <div className="tile reveal"><span className="label">THE COMPARABLE</span><strong className="sm">MECCHA CHAMELEON</strong><p>A self-described friendslop hide-and-seek game that passed 15 million copies sold in 2026.</p></div>
            <div className="tile tile-pink reveal"><span className="label">BLIND SIGHT</span><strong className="sm">BUILT FOR THAT MOMENT</strong><p>A friendslop multiplayer game in development, built to be played with friends, streamed and clipped.</p></div>
            <div className="tile reveal"><span className="label">AD SPACE &amp; PRODUCT PLACEMENT</span><strong className="sm">BRANDS INSIDE THE GAME</strong><p>In-game ad space and product placement are open to advertisers now. Brands sit in the game world as part of the scene.</p></div>
            <div className="tile reveal"><span className="label">ADVERTISER DASHBOARD</span><strong className="sm">DASHBOARD READY</strong><p>Placements are tracked in-game and reported through an advertiser dashboard that is already built — brands see exactly what they get.</p></div>
          </div>
          <p className="callout reveal"><strong>Why it matters:</strong> a viral friendslop game puts placements in front of every player and every stream. Ad revenue grows with the audience, not just with copies sold.</p>
          <p className="foot-line mono">REVENUE · AD SPACE + PRODUCT PLACEMENT</p>
        </div>
      </section>

      <section id="ask" data-n="17" data-label="The Ask">
        <div className="wrap">
          <Head kicker="WHY NOW" aside="THE ASK · LET’S BUILD THREE">The hard part is done. <em>The studio exists, the teams are signed, and all three games are playable.</em></Head>
          <div className="cols-3">
            <div className="panel panel-pink reveal"><h3 className="label pink">CLEAR PORTFOLIO</h3><p>Three titles, three genres, three audiences. Three independent revenue streams from a single investment.</p></div>
            <div className="panel panel-blue reveal"><h3 className="label">CLEAR COST</h3><p>$X.XXM funds the full 18-month build across all three titles. XX% of it goes to the people making the games.</p></div>
            <div className="panel panel-red reveal"><h3 className="label red">CLEAR RETURN</h3><p>XX% of net revenue on every title, in perpetuity, starting the day each game launches.</p></div>
          </div>
          <div className="end reveal">
            <img src={asset(`${DIR}/kato8-logo.webp`)} alt="" width="120" height="124" loading="lazy" />
            <p className="tagline">Three games. One studio. <em>Let’s build three.</em></p>
          </div>
          <p className="foot-line mono">EOF · KATO8.STUDIO.PITCH</p>
        </div>
      </section>

      </main>

      <footer className="foot mono">
        <span>KATO.8 STUDIOS · KATO8STUDIOS.COM · AUGUST 2026</span>
        <span className="dim">Design preview · figures are placeholders</span>
      </footer>
    </div>
  )
}
