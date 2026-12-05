import { useEffect, useRef } from 'react'
import { asset } from '../utils/asset'
import '../styles/last-light-deck.css'

/**
 * Last Light web deck: the Last Light investor deck rebuilt as one
 * continuous scrolling page, with a sticky section nav that follows the
 * reader, a progress line, and fade-ins as content scrolls into view.
 *
 * DESIGN PREVIEW ONLY. This repo and its Pages site are public, so every
 * financial figure (the ask, budget, deal terms, pricing and break-even) is
 * a placeholder (X's). The real deck is served privately through the
 * pitch-decks Worker from the private kato8-decks repo; never paste its
 * numbers here.
 *
 * Renders without the main-site Nav/Footer (see STANDALONE_ROUTES in
 * App.jsx): the deck has its own top bar.
 */
export default function LastLightDeckPage() {
  const root = useRef(null)
  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('ll-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('#where-n')
    const bar = el.querySelector('#progress')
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

    // Fade-ins (and the horde meter filling up).
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    el.querySelectorAll('.reveal, .meter').forEach((n) => io.observe(n))

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
      io.disconnect()
      html.classList.remove('ll-deck-page')
    }
  }, [])

  return (
    <div className="ll-deck" ref={root}>
      <header className="topbar">
        <a className="brand" href="#cover" aria-label="Back to the top">
          <img src={asset('/assets/sandbox/last-light/kato8-logo.png')} alt="" width="22" height="22" />
          <span>KATO.8 STUDIOS</span>
        </a>
        <nav className="sections" aria-label="Sections">
          <ol>
            <li><a href="#hook">The Hook</a></li>
            <li><a href="#gap">The Gap</a></li>
            <li><a href="#game">The Game</a></li>
            <li><a href="#pillars">Pillars</a></li>
            <li><a href="#innovation">Innovation</a></li>
            <li><a href="#hud">In-Game UI</a></li>
            <li><a href="#market">Market</a></li>
            <li><a href="#model">Business</a></li>
            <li><a href="#team">Team</a></li>
            <li><a href="#roadmap">Roadmap</a></li>
            <li><a href="#ask">The Ask</a></li>
            <li><a href="#close">Why Now</a></li>
          </ol>
        </nav>
        <span className="where" aria-hidden="true"><span id="where-n">01</span> / 13</span>
        <div className="progress" aria-hidden="true"><span id="progress"></span></div>
      </header>

      <main>

      <section id="cover" className="cover" data-n="01" data-label="Last Light">
        <div className="cover-art" aria-hidden="true" style={{ backgroundImage: `url(${asset('/assets/sandbox/last-light/lantern.webp')})` }}></div>
        <div className="wrap cover-inner">
          <p className="mono dim"><i className="dot" aria-hidden="true"></i>KATO.8 STUDIOS // INVESTOR PRESENTATION</p>
          <p className="kicker"><i className="tri" aria-hidden="true"></i>A TOP-DOWN SURVIVAL GAME</p>
          <h1 className="title">LAST<br />LIGHT<span className="cursor">_</span></h1>
          <p className="tagline">You don’t win.<br /><em>You last.</em></p>
          <dl className="cover-meta mono">
            <div><dt>BUILD</dt><dd>3.0 — AUG 2026</dd></div>
            <div><dt>FILE</dt><dd>LAST_LIGHT.PITCH</dd></div>
            <div><dt>STUDIO</dt><dd>KATO.8 STUDIOS</dd></div>
          </dl>
          <p className="scroll-cue mono dim" aria-hidden="true">SCROLL ↓</p>
        </div>
      </section>

      <section id="hook" data-n="02" data-label="The Hook">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>A SURVIVAL GAME ABOUT RESTRAINT</h2><span>00:00:42 ELAPSED · HORDE_PRESSURE: RISING</span></header>
          <ul className="hook-lines">
            <li className="reveal">Melee keeps you alive.</li>
            <li className="reveal">Guns make tomorrow worse.</li>
            <li className="reveal">Farming buys time, not safety.</li>
            <li className="reveal accent">Every cycle pushes you closer to collapse.</li>
          </ul>
          <p className="lede reveal"><em>Last Light</em> is an endless top-down survival game where every decision compounds. The horde never stops growing — you are only choosing how fast.</p>
        </div>
      </section>

      <section id="gap" data-n="03" data-label="The Gap">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>THE GAP IN THE GENRE</h2><span>SURVIVAL GENRE / 2026 · SUBJECT: GENRE_DRIFT</span></header>
          <h2 className="reveal">Survival games have inflated into open-world simulations. Players miss the original tension.</h2>
          <div className="cols-2">
            <div className="panel reveal">
              <h3 className="label">WHAT THE MARKET SHIPS</h3>
              <ul className="marks minus">
                <li>Skill trees, prestige, leveling treadmills</li>
                <li>10+ enemy variants, special infected</li>
                <li>Branching narrative, dialogue trees</li>
                <li>40-hour critical paths, then abandonment</li>
                <li>Combat power-fantasy with infinite ammo</li>
              </ul>
            </div>
            <div className="panel panel-hot reveal">
              <h3 className="label accent">WHAT LAST LIGHT DELIVERS</h3>
              <ul className="marks plus">
                <li>Interesting enemy types. Unique enemy utilization and automation.</li>
                <li>Restraint as the core mechanic — every bullet hurts</li>
                <li>The world tells the story.</li>
                <li>Endless run structure. Replay is the product.</li>
                <li>A base you defend, a farm you tend, a horde you can hear coming</li>
              </ul>
            </div>
          </div>
          <p className="callout reveal">Roguelikes proved players love restart loops. Cozy games proved they love tending. Survival proved they love fear. <strong>No one has put all three in the same room.</strong></p>
        </div>
      </section>

      <section id="game" data-n="04" data-label="The Game">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>WHAT YOU’RE FUNDING</h2><span>TOP-DOWN PIXEL · PC FIRST</span></header>
          <div className="cols-2 game">
            <div>
              <h2 className="big reveal">Harvest Moon meets <span className="accent">Project Zomboid.</span></h2>
              <p className="lede reveal">A fragile foothold in a collapsing world. Defend a home base. Manage limited resources. Farm for sustainability. Trade with unstable NPC settlements. Survive escalating horde cycles.</p>
              <ul className="chips mono reveal">
                <li>TOP-DOWN PIXEL ART</li><li>UNITY ENGINE</li><li>PC FIRST · CONSOLE LATER</li><li>SOLO · SINGLE-RUN</li>
              </ul>
              <p className="mono dim small reveal">GENRE: SURVIVAL · BASE-DEFENSE · COZY-ADJACENT</p>
            </div>
            <figure className="art reveal">
              <img src={asset('/assets/sandbox/last-light/lantern.webp')} alt="Last Light key art: a lantern glowing in the dark" loading="lazy" width="1600" height="963" />
              <figcaption className="mono dim">KEY ART — THE LANTERN</figcaption>
            </figure>
          </div>
          <div className="loop reveal">
            <h3 className="label">CORE LOOP</h3>
            <ol className="mono">
              <li>PREPARE</li><li>VENTURE</li><li>SCAVENGE</li><li>RETURN</li><li>REINFORCE</li><li>SURVIVE</li><li className="accent">REPEAT</li>
            </ol>
          </div>
          <div className="panel reveal">
            <h3 className="label">WHAT THE PLAYER DOES ALL RUN</h3>
            <p className="quote">Hold a base through the night, ration what you fire, and read the horde meter before it reads you.</p>
          </div>
        </div>
      </section>

      <section id="pillars" data-n="05" data-label="Design Pillars">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>FIVE PILLARS</h2><span>5 CONSTANTS · SCOPE_LOCK: ENABLED</span></header>
          <h2 className="reveal">Every system in the game traces back to one of these.</h2>
          <ol className="pillars">
            <li className="reveal"><span className="num mono">01</span><h3>HOME AS ANCHOR</h3><p>The base is the emotional center. Mostly calm. Never completely safe.</p></li>
            <li className="reveal"><span className="num mono">02</span><h3>MELEE FIRST</h3><p>Firearms are more powerful but pull more zombies your way taking more time to kill, melee is less effective but might keep time down</p></li>
            <li className="reveal"><span className="num mono">03</span><h3>PRESSURE OVER PROGRESSION</h3><p>No levels. No stat bloat. Difficulty scales through accumulated pressure.</p></li>
            <li className="reveal"><span className="num mono">04</span><h3>ENDLESS SURVIVAL</h3><p>No final cycle. The run ends only when the base is destroyed.</p></li>
            <li className="reveal"><span className="num mono">05</span><h3>READABILITY OVER CHAOS</h3><p>Danger is always communicated. Horde meter, environmental cues, audio.</p></li>
          </ol>
        </div>
      </section>

      <section id="innovation" data-n="06" data-label="Innovation">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>THE INNOVATION</h2><span>HORDE PRESSURE SYSTEM</span></header>
          <h2 className="reveal">A single visible meter that turns every action into a dilemma.</h2>
          <div className="meter reveal" id="meter">
            <div className="meter-top mono"><span className="dim">HORDE METER</span><span className="accent">PRESSURE: CRITICAL ▲</span></div>
            <div className="meter-bar"><span></span></div>
            <div className="meter-scale mono"><span>CALM</span><span>BUILDING</span><span>HUNTED</span><span>OVERWHELMED</span></div>
          </div>
          <div className="cols-2">
            <div className="reveal">
              <h3 className="label">PRESSURE GOES UP WHEN YOU…</h3>
              <ul className="marks plus loud">
                <li><strong>Fire a gun.</strong> Noise pulls enemies.</li>
                <li><strong>Stay too long in the wasteland.</strong> Cities, ruins, picked-over loot zones spike risk.</li>
                <li><strong>Over-expand your farm.</strong> More plots = more food = more raid signal.</li>
                <li><strong>Trade aggressively.</strong> NPC bases are fragile. Visiting them costs.</li>
                <li><strong>Just… wait.</strong> Time itself is a pressure source.</li>
              </ul>
            </div>
            <div className="reveal">
              <h3 className="label">WHY THIS WORKS</h3>
              <p className="lede strong">The meter is <span className="accent">always visible</span>. Every player input is a small bet against it.</p>
              <p className="lede">The system is legible enough for a streamer to narrate, deep enough for a forum to argue about, and tunable without new content.</p>
            </div>
          </div>
          <p className="mono dim small">SYSTEM: HORDE_METER · HOT_SPOTS · SHARED_AMMO</p>
        </div>
      </section>

      <section id="hud" data-n="07" data-label="In-Game UI">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>THE PLAYER ALWAYS KNOWS</h2><span>HUD MOCKUP · UI: STATIC + EVENT-DRIVEN</span></header>
          <h2 className="reveal">Three numbers, one meter, one window onto the world.</h2>
          <div className="hud reveal" aria-label="Heads-up display mockup">
            <div className="hud-view mono"><span>[ GAME_VIEWPORT_TOP_DOWN.PNG ]</span></div>
            <div className="hud-bar mono">
              <div><span className="dim">HEALTH</span><span className="hp"><i></i><i></i><i></i><i className="off"></i><i className="off"></i></span></div>
              <div><span className="dim">SHARED AMMO POOL</span><strong className="accent">037 / 200</strong></div>
              <div className="grow"><span className="dim">HORDE METER</span><span className="mini-meter"><span></span></span><span className="small">NEXT WAVE: ~04:12</span></div>
            </div>
            <p className="hud-alert mono">BASE PERIMETER · DUSK · ZOMBIES INBOUND FROM NW</p>
          </div>
          <div className="cols-3">
            <div className="reveal"><h3 className="label">ALWAYS VISIBLE</h3><ul className="dots"><li>Health</li><li>Horde meter</li></ul></div>
            <div className="reveal"><h3 className="label">CONDITIONALLY SHOWN</h3><ul className="dots"><li>Base alerts</li><li>Farming damage</li></ul></div>
            <div className="reveal"><h3 className="label accent">DESIGN PRINCIPLE</h3><p>No UI overload. Critical info surfaces only when it changes the next decision.</p></div>
          </div>
        </div>
      </section>

      <section id="market" data-n="08" data-label="Market">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>WHERE WE SIT</h2><span>POSITIONING: HARVEST_MOON × PROJECT_ZOMBOID</span></header>
          <h2 className="reveal">A proven hybrid audience nobody is serving directly.</h2>
          <div className="reveal table-wrap">
            <h3 className="label">PROOF POINTS — STEAM</h3>
            <table className="data">
              <thead><tr><th>Title</th><th>Positioning</th><th className="num">Reviews</th></tr></thead>
              <tbody>
                <tr><td>Project Zomboid</td><td>Top-down survival, sandbox, melee-first</td><td className="num">230k+</td></tr>
                <tr><td>They Are Billions</td><td>Base defense, horde pressure</td><td className="num">55k+</td></tr>
                <tr><td>Stardew Valley</td><td>Cozy farming, single-dev breakout</td><td className="num">770k+</td></tr>
                <tr><td>Don’t Starve</td><td>Survival, art-led, pressure curve</td><td className="num">240k+</td></tr>
                <tr><td>Mini Motorways / Mini Metro</td><td>Single-system difficulty design</td><td className="num">90k+</td></tr>
              </tbody>
            </table>
            <p className="small dim">Public Steam review counts as a directional indicator of category demand. Last Light sits at the intersection of all five.</p>
          </div>
          <div className="cols-3 stats">
            <div className="stat reveal"><span className="label">SURVIVAL CRAFTING — STEAM TAG</span><strong>10K+</strong><p>titles tagged. The audience is large and habitual.</p></div>
            <div className="stat reveal"><span className="label">PIXEL ART — STEAM TAG</span><strong>30K+</strong><p>titles. Lowest content cost per unit of player retention.</p></div>
            <div className="stat stat-hot reveal"><span className="label accent">OUR LANE</span><strong>1</strong><p>Last Light is the only title combining endless survival, base defense, and farming under a single visible pressure system.</p></div>
          </div>
        </div>
      </section>

      <section id="model" data-n="09" data-label="Business Model">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>HOW WE MAKE MONEY</h2><span>MODEL: PREMIUM_PC · CONSOLE_AFTER</span></header>
          <h2 className="reveal">One-time premium PC release on Steam. Console after launch.</h2>
          <div className="cols-3 stats">
            <div className="stat reveal"><span className="label">TARGET PRICE</span><strong className="accent">$XX.XX</strong><p>Indie sweet spot. Competitive with Project Zomboid, Don’t Starve.</p></div>
            <div className="stat reveal"><span className="label">PLATFORM</span><strong>PC →</strong><p>Steam at launch. Console (Switch / PS / Xbox) within 12 months post-launch.</p></div>
            <div className="stat reveal"><span className="label">REPLAY HORIZON</span><strong>∞</strong><p>Endless run structure. Replay is the product. No DLC required to re-engage players.</p></div>
          </div>
          <div className="cols-2">
            <div className="reveal">
              <h3 className="label">REVENUE PATHS</h3>
              <ol className="numbered">
                <li><strong>Base game sale.</strong> Premium one-time purchase.</li>
                <li><strong>Console SKUs.</strong> Switch, PS5, Xbox — same content, second revenue wave.</li>
                <li><strong>Cosmetic packs (post-launch).</strong> Optional, never gameplay-altering.</li>
                <li><strong>Free content updates.</strong> Drives wishlist conversion and review-bumps.</li>
              </ol>
            </div>
            <div className="reveal">
              <h3 className="label">WHAT WE’RE NOT DOING</h3>
              <ul className="marks minus">
                <li>Live service / battle pass</li>
                <li>Microtransactions on gameplay</li>
                <li>F2P with monetized friction</li>
                <li>NFTs, blockchain, crypto anything</li>
                <li>Multiplayer in v1.0 — explicitly out of scope</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="team" data-n="10" data-label="Team">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>WHO BUILDS IT</h2><span>KATO.8 STUDIOS · MODEL: REV_SHARE</span></header>
          <h2 className="reveal">A ten-person rev-share team. Lean by design.</h2>
          <ul className="people">
            <li className="reveal"><span className="label">DESIGN</span><strong>Ryan Kenfield</strong><span>Game / Level Designer</span></li>
            <li className="reveal"><span className="label">ENGINEERING</span><strong>Carlos Trujillo</strong><span>Engineer</span></li>
            <li className="reveal"><span className="label">ART</span><strong>Deyanira Babcock</strong><span>2D Artist</span></li>
            <li className="reveal"><span className="label">ART</span><strong>Kit Hannay</strong><span>2D Artist / Animator / UI</span></li>
            <li className="reveal"><span className="label">ART</span><strong>Maya Gangadharan</strong><span>2D Artist</span></li>
            <li className="reveal"><span className="label">ART</span><strong>Marcus Gordon</strong><span>2D Artist</span></li>
            <li className="reveal"><span className="label">ART</span><strong>Nadav Havilio</strong><span>2D Artist</span></li>
            <li className="reveal"><span className="label">ART · UX</span><strong>Pedro Silva</strong><span>2D Artist / UX-UI</span></li>
            <li className="reveal"><span className="label">AUDIO</span><strong>Anthony Groce</strong><span>Sound Design / Implementation</span></li>
            <li className="reveal"><span className="label">AUDIO</span><strong>Sandy C.</strong><span>Sound Designer</span></li>
          </ul>
          <div className="cols-3">
            <div className="reveal"><h3 className="label">STRUCTURE</h3><p>Rev-share core team — aligned incentives, low cash burn, founder-led.</p></div>
            <div className="reveal"><h3 className="label">STUDIO</h3><p>Kato.8 Studios — California LLC. Bank, accounting, dev tools all in place.</p></div>
            <div className="reveal"><h3 className="label">PIPELINE</h3><p>Last Light is the first of three planned titles. The team has already started.</p></div>
          </div>
        </div>
      </section>

      <section id="roadmap" data-n="11" data-label="Traction + Roadmap">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>WHERE WE ARE</h2><span>CRITICAL_PATH: SLICE → PRODUCTION → BETA → LAUNCH</span></header>
          <h2 className="reveal">Studio is real. Team is signed. Vertical slice is in flight.</h2>
          <ol className="timeline">
            <li className="done reveal"><span className="label">DONE</span><strong>Studio setup.</strong><p>CA LLC, bank, accounting, dev tools.</p></li>
            <li className="now reveal"><span className="label accent">IN PROGRESS</span><strong>Vertical slice.</strong><p>Core loop, melee, horde meter, base prototype.</p></li>
            <li className="reveal"><span className="label">MONTH 0–6 · POST-FUND</span><strong>Production ramp.</strong><p>Full team to FT cadence. Steam page + wishlist campaign.</p></li>
            <li className="reveal"><span className="label">MONTH 7–14</span><strong>Closed beta.</strong><p>Content complete. Tuning the pressure curve. Streamer outreach.</p></li>
            <li className="reveal"><span className="label">MONTH 18 · LAUNCH</span><strong>1.0 on Steam.</strong><p>Console SKUs the following year.</p></li>
          </ol>
          <div className="cols-4 stats">
            <div className="stat reveal"><span className="label">CA LLC</span><strong className="accent">✓</strong><p>Filed and active</p></div>
            <div className="stat reveal"><span className="label">CORE TEAM</span><strong>7</strong><p>Signed on rev-share</p></div>
            <div className="stat reveal"><span className="label">GDD</span><strong>v2.2</strong><p>Authoritative, scope-locked</p></div>
            <div className="stat reveal"><span className="label">SLICE</span><strong>~40%</strong><p>Vertical slice in progress</p></div>
          </div>
          <p className="small dim">Full build is 18 months per the investor budget. Pre-production and playable demo are complete.</p>
        </div>
      </section>


      <section id="ask" data-n="12" data-label="The Ask">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>THE ASK</h2><span>RAISE: $XXXK · TERM: 18MO · REV_SHARE: XX%</span></header>
          <p className="ask-total reveal">$XXX,XXX</p>
          <h2 className="reveal">18 months. One game. Shipped.</h2>
          <div className="ask">
            <div className="reveal table-wrap">
              <h3 className="label">BUDGET SCENARIOS — LAST LIGHT</h3>
              <table className="data grid4">
                <colgroup><col className="c1" /><col /><col /><col className="c4" /></colgroup>
                <thead><tr><th>Scenario</th><th className="num">Team</th><th className="num">Overhead</th><th className="num">Total</th></tr></thead>
                <tbody>
                  <tr><td className="scn">12 <span className="long">months</span><span className="short">mo</span></td><td className="num">$XXX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td className="scn">15 <span className="long">months</span><span className="short">mo</span></td><td className="num">$XXX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr className="hot"><td className="scn">18 <span className="long">months · full build</span><span className="short">mo<small>full build</small></span></td><td className="num">$XXX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XXX,XXX</td></tr>
                </tbody>
              </table>
            </div>
            <div className="reveal table-wrap">
              <h3 className="label">18-MONTH USE OF FUNDS</h3>
              <table className="data grid4 funds">
                <colgroup><col className="c1" /><col /><col /><col className="c4" /></colgroup>
                <thead><tr><th>Category</th><th className="notes" colSpan="2">Notes</th><th className="num">USD</th></tr></thead>
                <tbody>
                  <tr><td>Team compensation</td><td className="notes" colSpan="2">Rev-share team, market-rate equivalent</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Software &amp; tools</td><td className="notes" colSpan="2">Unity, Adobe, GitHub, Jira, Aseprite, comms</td><td className="num">$XX,XXX</td></tr>
                  <tr><td>Production</td><td className="notes" colSpan="2">QA testing, freelance art passes</td><td className="num">$X,XXX</td></tr>
                  <tr><td>Legal / admin</td><td className="notes" colSpan="2">CA LLC filing, CPA, rev-share contracts</td><td className="num">$X,XXX</td></tr>
                  <tr><td>Marketing</td><td className="notes" colSpan="2">Steam capsule, trailer, social</td><td className="num">$XX,XXX</td></tr>
                  <tr className="hot"><td>Overhead subtotal</td><td className="notes" colSpan="2">Studio ops + production, 18mo</td><td className="num">$XX,XXX</td></tr>
                </tbody>
                <tfoot><tr><td colSpan="3">TOTAL ASK</td><td className="num">$XXX,XXX</td></tr></tfoot>
              </table>
            </div>
            <div className="cols-2">
              <div className="reveal table-wrap">
                <h3 className="label">DEAL TERMS</h3>
                <table className="data terms">
                  <tbody>
                    <tr><td>Investment (18-month build)</td><td className="num">$XXX,XXX</td></tr>
                    <tr><td>Investor rev-share</td><td className="num accent">XX%</td></tr>
                    <tr><td>Founder retains</td><td className="num">XX%</td></tr>
                    <tr><td>Team rev-share</td><td className="num">XX%</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="panel reveal">
                <h3 className="label accent">BREAK-EVEN — $XX.XX PRICE POINT</h3>
                <p>Net per unit is $XX.XX after the Steam cut and the investor rev-share. Break-even lands at ~XXK units on the 12-month budget, ~XXK at 15 months, and ~XXK on the full 18-month build.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="close" data-n="13" data-label="Why Now">
        <div className="wrap">
          <header className="frame-head"><h2 className="kicker"><i className="tri" aria-hidden="true"></i>WHY NOW</h2><span>END OF TRANSMISSION · EOF · LAST_LIGHT.PITCH</span></header>
          <h2 className="big reveal">The survival genre has gotten heavier.<br /><span className="accent">We’re betting players want it tighter.</span></h2>
          <div className="cols-3">
            <div className="panel reveal"><h3 className="label">CLEAR DESIGN</h3><p>A scope-locked GDD. One enemy type, one meter, one pillar idea: restraint.</p></div>
            <div className="panel reveal"><h3 className="label">CLEAR TEAM</h3><p>Seven people, signed, on rev-share. Studio incorporated and operational.</p></div>
            <div className="panel reveal"><h3 className="label">CLEAR ASK</h3><p>$XXXK, 18 months, XX% rev-share. One game shipped, one investor aligned.</p></div>
          </div>
          <p className="tagline end reveal">You don’t win. <em>You last.</em></p>
        </div>
      </section>

      </main>

      <footer className="foot mono">
        <img src={asset('/assets/sandbox/last-light/kato8-logo.png')} alt="" width="28" height="28" />
        <span>KATO.8 STUDIOS · LAST LIGHT · AUGUST 2026</span>
        <span className="dim">Design preview · figures are placeholders</span>
      </footer>
    </div>
  )
}
