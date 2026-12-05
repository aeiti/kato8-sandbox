import { useEffect, useRef } from 'react'
import { asset } from '../utils/asset'
import '../styles/big-boss-cleanup-deck.css'

/**
 * Big Boss Cleanup web deck: the Big Boss Cleanup investor deck rebuilt as
 * one continuous scrolling page, dressed as an arcade fighting game (stage
 * counter, HP bar, combo hits, fighter select, tournament bracket), with a
 * sticky section nav that follows the reader, a progress line, and fade-ins
 * as content scrolls into view.
 *
 * DESIGN PREVIEW ONLY. This repo and its Pages site are public, so every
 * financial figure (the ask, budget, use of funds, deal terms, pricing and
 * break-even) is a placeholder (X's). The real deck is served privately
 * through the pitch-decks Worker from the private kato8-decks repo; never
 * paste its numbers here.
 *
 * Renders without the main-site Nav/Footer (see STANDALONE_ROUTES in
 * App.jsx): the deck has its own top bar.
 */
export default function BigBossCleanupDeckPage() {
  const root = useRef(null)
  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('bbc-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('#bbc-where-n')
    const bar = el.querySelector('#bbc-progress')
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

    // Fade-ins (and the HP bar / HUD bars filling up).
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    el.querySelectorAll('.reveal, .hp-bar, .hud').forEach((n) => io.observe(n))

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
      io.disconnect()
      html.classList.remove('bbc-deck-page')
    }
  }, [])

  const img = (name) => asset(`/assets/sandbox/big-boss-cleanup/deck/${name}`)

  return (
    <div className="bbc-deck" ref={root}>
      <header className="topbar">
        <a className="brand" href="#cover" aria-label="Back to the top">
          <img src={asset('/assets/sandbox/last-light/kato8-logo.png')} alt="" width="22" height="22" />
          <span>KATO.8 STUDIOS</span>
        </a>
        <nav className="sections" aria-label="Sections">
          <ol>
            <li><a href="#hook">The Hook</a></li>
            <li><a href="#opening">The Opening</a></li>
            <li><a href="#game">The Game</a></li>
            <li><a href="#pillars">Pillars</a></li>
            <li><a href="#innovation">Innovation</a></li>
            <li><a href="#payoff">The Payoff</a></li>
            <li><a href="#market">Market</a></li>
            <li><a href="#model">Business Model</a></li>
            <li><a href="#roster">Team</a></li>
            <li><a href="#bracket">Roadmap</a></li>
            <li><a href="#ask">The Ask</a></li>
            <li><a href="#close">Why Now</a></li>
          </ol>
        </nav>
        <span className="where" aria-hidden="true">STAGE <span id="bbc-where-n">01</span> / 13</span>
        <div className="progress" aria-hidden="true"><span id="bbc-progress"></span></div>
      </header>

      <main>

      <section id="cover" className="cover" data-n="01" data-label="Big Boss Cleanup">
        <div className="cover-art" aria-hidden="true" style={{ backgroundImage: `url(${img('after.webp')})` }}></div>
        <div className="wrap cover-inner">
          <p className="mono gold cover-top"><span>KATO.8 STUDIOS</span><span className="red">1P · INSERT COIN</span></p>
          <p className="kicker gold"><i className="play" aria-hidden="true"></i>CHAMPIONSHIP AFTERMATH SIM</p>
          <p className="press-start mono">PRESS START</p>
          <h1 className="title"><span>BIG BOSS</span><span className="gold">CLEAN<i aria-hidden="true">·</i>UP</span></h1>
          <p className="versus"><span className="red">YOU</span> VS <span className="cyan">THE MESS</span></p>
          <p className="tagline">The fight is over. The fans are gone.<br />Somebody has to put the arena back together.</p>
          <dl className="cover-meta mono">
            <div><dt>DECK</dt><dd>PITCH DECK · V2.0</dd></div>
            <div><dt>FILE</dt><dd>BBC.PITCH</dd></div>
            <div><dt>STUDIO</dt><dd>KATO.8 STUDIOS · © 2026</dd></div>
          </dl>
          <p className="scroll-cue mono" aria-hidden="true">SCROLL ↓</p>
        </div>
      </section>

      <section id="hook" data-n="02" data-label="The Hook">
        <div className="wrap">
          <header className="frame-head"><span className="gold">02 · THE HOOK</span><span className="red">RESTORATION FANTASY</span><span className="gold">STAGE 02 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>A CLEANING GAME WITH A KICK</h2>
          <ul className="hook-lines">
            <li className="reveal">The fight is over.</li>
            <li className="reveal">The crowd is gone.</li>
            <li className="reveal gold">Someone has to mop up.</li>
          </ul>
          <div className="hp-bar mono" aria-label="Health bar, full">
            <span className="hp-label">HP</span>
            <span className="hp-track"><span></span></span>
            <span className="red">100/100</span>
          </div>
          <p className="lede wide reveal"><strong className="gold">Big Boss Cleanup</strong> is a first-person restoration sim where every level is the aftermath of a championship fight. You scrub the blood off the canvas, weld the broken cage, and put the trophies back on the shelf — across <strong>10–12 iconic combat arenas at launch</strong>, from sumo bathhouses to neon street-fighter alleys.</p>
          <p className="tag mono">GENRE · RESTORATION SIM · COZY · ARCADE-CODED</p>
        </div>
      </section>

      <section id="opening" data-n="03" data-label="The Opening">
        <div className="wrap">
          <header className="frame-head"><span className="gold">03 · THE OPENING</span><span className="red">FIGHT! FIGHT! FIGHT!</span><span className="gold">STAGE 03 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE OPENING IN THE GENRE</h2>
          <p className="headline reveal">PowerWash proved cleaning sells. <span className="red">Nobody has given the genre a stage worth fighting on.</span></p>
          <div className="cols-2 versus-panels">
            <div className="panel tabbed reveal">
              <span className="tab tab-dim mono">LOSER</span>
              <h3 className="label">WHAT THE CATEGORY SHIPS</h3>
              <ul className="marks minus">
                <li>Generic suburban driveways and garages</li>
                <li>Pure utility — wash, percentage ticks up, leave</li>
                <li>No place. No stakes. No reason to linger.</li>
                <li>The “after” feels like a checklist, not a transformation</li>
              </ul>
            </div>
            <div className="panel tabbed panel-red reveal">
              <span className="tab tab-red mono">WINNER</span>
              <h3 className="label red">WHAT BIG BOSS CLEANUP DELIVERS</h3>
              <ul className="marks plus">
                <li><strong>Iconic combat stages.</strong> Each arena is a championship aftermath, not a checklist.</li>
                <li><strong>Restoration, not just cleaning.</strong> Repair the cage. Replace the trophies. Patch the canvas.</li>
                <li className="gold"><strong className="gold">The arena comes back to life.</strong> Finish the job and the house is ready for the next fight to begin.</li>
                <li><strong>A combat-game roster of stages.</strong> 10–12 at launch, 3–5 unlockable, 10+ more via DLC.</li>
              </ul>
            </div>
          </div>
          <p className="tag mono">POSITION · POWERWASH × STREET FIGHTER STAGE SELECT</p>
        </div>
      </section>

      <section id="game" data-n="04" data-label="The Game">
        <div className="wrap">
          <header className="frame-head"><span className="gold">04 · THE GAME</span><span className="red">PLAYER 1 · ROUND 1 · FIGHT</span><span className="gold">STAGE 04 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>WHAT YOU’RE FUNDING</h2>
          <div className="cols-2 game">
            <div>
              <p className="headline reveal">A first-person <span className="gold">restoration sim with fight-night damage.</span></p>
              <p className="lede reveal">Each arena is a single-session, 20–30-minute restoration of a famous combat stage. The vertical slice opens at <strong className="gold">The Japanese Bathhouse</strong> — a sumo bathhouse the day after the title belt was decided.</p>
              <dl className="specs reveal">
                <div><dt className="label">ENGINE</dt><dd>UNREAL 5</dd></div>
                <div><dt className="label">PLATFORM</dt><dd>PC · STEAM</dd></div>
                <div><dt className="label">SESSION</dt><dd>20–30 MIN</dd></div>
                <div><dt className="label">PERSPECTIVE</dt><dd>FIRST PERSON</dd></div>
              </dl>
            </div>
            <div className="shots">
              <figure className="shot shot-cyan reveal">
                <img src={img('bathhouse.webp')} alt="In-engine view of the Japanese bathhouse arena: tiled floor, wash stations and a mountain mural" loading="lazy" width="1332" height="642" />
                <figcaption className="mono">IN-ENGINE · THE CHAMPION’S REST</figcaption>
              </figure>
              <div className="shots-row">
                <figure className="shot shot-gold reveal">
                  <img src={img('props.webp')} alt="Two bathhouse props: an empty bowl and a bowl of stew" loading="lazy" width="998" height="686" />
                  <figcaption className="mono">PROPS · BREAK · MEND</figcaption>
                </figure>
                <figure className="shot shot-gold reveal">
                  <img src={img('wash-floor.webp')} alt="Blockout of the bathhouse wash floor with rows of stools and buckets" loading="lazy" width="1600" height="698" />
                  <figcaption className="mono">WASH FLOOR · BLOCKOUT</figcaption>
                </figure>
              </div>
            </div>
          </div>
          <div className="loop reveal">
            <h3 className="label">CORE LOOP</h3>
            <ol className="mono">
              <li>ARRIVE</li><li>ASSESS</li><li>CLEAN</li><li>REPAIR</li><li>PLACE</li><li>COMPLETE</li><li className="red">REVEAL</li>
            </ol>
          </div>
          <p className="tag mono">SLICE · STAGE 1 · “THE CHAMPION’S REST”</p>
        </div>
      </section>

      <section id="pillars" data-n="05" data-label="Design Pillars">
        <div className="wrap">
          <header className="frame-head"><span className="gold">05 · DESIGN PILLARS</span><span className="red">FIVE-HIT COMBO</span><span className="gold">STAGE 05 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>FIVE PILLARS · ONE COMBO</h2>
          <p className="headline reveal">Every system traces back to one of these.</p>
          <ol className="pillars">
            <li className="reveal"><span className="label cyan">HIT 01</span><span className="hit">×1</span><h3>TACTILE FEEDBACK</h3><p>Every clean stroke registers. Grime peels in real time.</p></li>
            <li className="reveal"><span className="label cyan">HIT 02</span><span className="hit">×2</span><h3>STAGES, NOT LEVELS</h3><p>Iconic combat arenas players already love. No filler.</p></li>
            <li className="reveal"><span className="label cyan">HIT 03</span><span className="hit">×3</span><h3>RESTORE, DON’T RESET</h3><p>Repair. Replace. Re-rack. Not just dirt removal.</p></li>
            <li className="reveal"><span className="label cyan">HIT 04</span><span className="hit">×4</span><h3>READY FOR THE NEXT FIGHT</h3><p>The house comes back to life at 100%. Reward is mood.</p></li>
            <li className="finish reveal"><span className="label red">FINISH HIM</span><span className="hit">×5</span><h3>FREE-ROAM, GENTLY GUIDED</h3><p>All objectives open from the start. The arena teaches order.</p></li>
          </ol>
          <p className="tag mono">SCOPE · LOCKED</p>
        </div>
      </section>

      <section id="innovation" data-n="06" data-label="Innovation">
        <div className="wrap">
          <header className="frame-head"><span className="gold">06 · INNOVATION</span><span className="red">SPECIAL MOVE · UNLOCKED</span><span className="gold">STAGE 06 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE INNOVATION</h2>
          <p className="headline reveal">Restoration, not cleaning. <span className="gold">Repair the broken object — and let the scar show.</span></p>
          <div className="cols-2">
            <div>
              <p className="lede reveal">Cracked tile gets fused with a glowing weld-line. Splintered cage rope gets re-laced. Knocked-out trophies go back on their pedestals. The repair is part of the trophy.</p>
              <h3 className="label cyan reveal">SIX OBJECTIVE FAMILIES</h3>
              <ol className="objectives reveal">
                <li><span className="num mono">01</span><strong>Wash The Canvas</strong> — drain, scrub, refill the central arena floor</li>
                <li><span className="num mono">02</span><strong>Restore The Floor</strong> — a grid-based dirt density pass</li>
                <li><span className="num mono">03</span><strong>Defend The Walls</strong> — wood paneling, signage, decorative tile</li>
                <li><span className="num mono">04</span><strong>Mend What’s Broken</strong> — repair with glowing scar-weld</li>
                <li><span className="num mono">05</span><strong>Re-Rack The Trophies</strong> — place 12 objects on their ghost outlines</li>
                <li className="gold"><span className="num mono">06</span><strong>Ready The House</strong> — power up, lights on, ready for the next fight</li>
              </ol>
            </div>
            <div className="hud-stack">
              <div className="panel tabbed panel-cyan hud" aria-label="Restoration HUD mockup">
                <span className="tab tab-cyan mono">HUD MOCK</span>
                <h3 className="label cyan">RESTORATION HUD</h3>
                <ul className="hud-rows mono">
                  <li><span>○ Wash The Canvas</span><span className="hud-bar" style={{ '--fill': '45%' }}><i></i></span><span>45%</span></li>
                  <li className="gold"><span>✓ Restore The Floor</span><span className="hud-bar" style={{ '--fill': '100%' }}><i></i></span><span>100%</span></li>
                  <li><span>○ Defend The Walls</span><span className="hud-bar" style={{ '--fill': '28%' }}><i></i></span><span>28%</span></li>
                  <li className="red"><span>○ Mend What’s Broken</span><span></span><span>[3/6 fixed]</span></li>
                  <li className="red"><span>○ Re-Rack The Trophies</span><span></span><span>[8/12]</span></li>
                  <li className="red"><span>○ Ready The House</span><span></span><span>[locked]</span></li>
                </ul>
              </div>
              <div className="panel tabbed panel-gold reveal">
                <span className="tab tab-gold mono">SPECIAL</span>
                <h3 className="label gold">RESTORATION VISION (X-RAY MODE)</h3>
                <p>A 5-second highlight overlay. <span className="xr-blue">Blue</span> = missing object. <span className="xr-orange">Orange</span> = repair. <span className="xr-red">Red</span> = dirt. <span className="xr-green">Green</span> = done. 10s cooldown.</p>
              </div>
            </div>
          </div>
          <p className="tag mono">SYSTEM · 6 OBJECTIVES · X-RAY VISION · COMBO METER</p>
        </div>
      </section>

      <section id="payoff" data-n="07" data-label="The Transformation">
        <div className="wrap">
          <header className="frame-head"><span className="gold">07 · THE TRANSFORMATION</span><span className="red">K.O. → REBUILT</span><span className="gold">STAGE 07 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE PAYOFF</h2>
          <p className="headline reveal"><span className="gold">When the last objective gets completed, the arena comes back to life</span> — ready for the next match to begin.</p>
          <div className="before-after">
            <figure className="shot shot-dim reveal">
              <img src={img('before.webp')} alt="Before: the bathhouse wrecked, with cracked walls, overturned stools and stains on the tile" loading="lazy" width="1200" height="541" />
              <figcaption className="mono">IN-ENGINE · BLOCKOUT · WRECKED STATE</figcaption>
              <p><span className="badge badge-dim mono">BEFORE</span>Overturned stools, cracked tile, shattered displays, blood on the canvas.</p>
            </figure>
            <span className="vs" aria-hidden="true">VS</span>
            <figure className="shot shot-gold reveal">
              <img src={img('after.webp')} alt="After: the same bathhouse restored, clean tile and stools set neatly in rows" loading="lazy" width="1200" height="541" />
              <figcaption className="mono gold">PAINT-OVER · TARGET LOOK · RESTORED</figcaption>
              <p><span className="badge badge-red mono">AFTER</span>Order restored. Trophies racked. Scar-welds glowing gold. The house is ready.</p>
            </figure>
          </div>
          <p className="tag mono">FEATURE · 4-SHOT COMPLETION REPLAY</p>
        </div>
      </section>

      <section id="market" data-n="08" data-label="Market">
        <div className="wrap">
          <header className="frame-head"><span className="gold">08 · MARKET</span><span className="red">SCOREBOARD</span><span className="gold">STAGE 08 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>WHERE WE SIT</h2>
          <p className="headline reveal">A proven category, <span className="gold">an unoccupied lane.</span></p>
          <div className="reveal table-wrap">
            <h3 className="label cyan">PROOF POINTS — STEAM HIGH SCORES</h3>
            <table className="data scoreboard">
              <thead><tr><th>Title</th><th>Positioning</th><th className="num">Reviews</th></tr></thead>
              <tbody>
                <tr><td>PowerWash Simulator</td><td>First-person cleaning, satisfying loop</td><td className="num">100K+</td></tr>
                <tr><td>House Flipper</td><td>Restoration, repair, decor placement</td><td className="num">160K+</td></tr>
                <tr><td>Unpacking</td><td>Tactile placement, narrative through objects</td><td className="num">75K+</td></tr>
                <tr><td>A Short Hike</td><td>Quiet, finite, considered place</td><td className="num">50K+</td></tr>
                <tr><td>Dave the Diver</td><td>Genre-bender breakout, cult-coded sim</td><td className="num">170K+</td></tr>
              </tbody>
            </table>
            <p className="small dim">Public Steam review counts as a directional indicator of category demand.</p>
          </div>
          <div className="cols-3 stats">
            <div className="stat reveal"><span className="label cyan">CLEANING SIMS — STEAM TAG</span><strong>700+</strong><p>titles. Habitual category, low-friction onboarding.</p></div>
            <div className="stat reveal"><span className="label cyan">COZY GAMES — STEAM TAG</span><strong>8K+</strong><p>titles. Fastest-growing audience in PC gaming.</p></div>
            <div className="stat stat-hot reveal"><span className="label red">OUR LANE · UNCONTESTED</span><strong>1</strong><p>The only restoration sim built around iconic combat arenas.</p></div>
          </div>
          <p className="tag mono">POSITIONING · POWERWASH × STAGE SELECT</p>
        </div>
      </section>

      <section id="model" data-n="09" data-label="Business Model">
        <div className="wrap">
          <header className="frame-head"><span className="gold">09 · BUSINESS MODEL</span><span className="red">CONTINUE? · 9</span><span className="gold">STAGE 09 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>HOW WE MAKE MONEY</h2>
          <p className="headline reveal">Premium PC release. <span className="gold">Stage packs as DLC.</span> Console to follow.</p>
          <div className="cols-3 boxes">
            <div className="box reveal"><span className="label cyan">TARGET PRICE</span><strong>$XX.XX</strong><p>Premium indie sweet spot. Break-even at ~XXK units on the 12-month budget.</p></div>
            <div className="box reveal"><span className="label cyan">LAUNCH ROSTER</span><strong>10–12</strong><p>stages at launch, plus 3–5 unlockable bonus arenas.</p></div>
            <div className="box reveal"><span className="label cyan">CONTENT ROADMAP</span><strong>10+ DLC</strong><p>Each stage pack is a paid expansion: alley, dojo, ring, octagon, esports arena.</p></div>
          </div>
          <div className="vs-rule" aria-hidden="true"><span>VS</span></div>
          <div className="cols-2">
            <div className="reveal">
              <h3 className="label gold">REVENUE PATHS</h3>
              <ol className="numbered">
                <li><strong>Base game.</strong> 10–12 launch stages at $XX.XX.</li>
                <li><strong>Stage packs.</strong> Themed DLC at $X.XX each. Two per year.</li>
                <li><strong>Console SKUs.</strong> Switch + PS5 post-launch.</li>
              </ol>
            </div>
            <div className="reveal">
              <h3 className="label red">WHAT WE’RE NOT DOING</h3>
              <ul className="marks minus">
                <li>Live service or pay-to-clean energy meters</li>
                <li>Combat, scoring, or fail states in the game</li>
                <li>NFTs, loot boxes, or any of that nonsense</li>
              </ul>
            </div>
          </div>
          <p className="tag mono">MODEL · PREMIUM + STAGE PACK DLC</p>
        </div>
      </section>

      <section id="roster" data-n="10" data-label="Team">
        <div className="wrap">
          <header className="frame-head"><span className="gold">10 · TEAM</span><span className="red">SELECT YOUR FIGHTER</span><span className="gold">STAGE 10 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE ROSTER</h2>
          <p className="headline gold reveal">A nine-fighter rev-share studio. 3D-first.</p>
          <ul className="fighters">
            <li className="reveal"><span className="label red">DESIGN · DEV</span><strong>SOPHIA J.</strong><span>Game Designer · Developer · Artist</span></li>
            <li className="reveal"><span className="label red">ENGINEERING</span><strong>JESS C.</strong><span>Lead Unreal Developer</span></li>
            <li className="reveal"><span className="label red">ENGINEERING</span><strong>JOSH D.N.</strong><span>Unreal Developer</span></li>
            <li className="reveal"><span className="label red">ENGINEERING</span><strong>MICHAEL A.</strong><span>Unreal Developer</span></li>
            <li className="reveal"><span className="label red">ART</span><strong>JUSTIN N.</strong><span>Lead 3D Artist</span></li>
            <li className="reveal"><span className="label red">ART</span><strong>ADAM E.</strong><span>3D Artist</span></li>
            <li className="reveal"><span className="label red">ART</span><strong>JACOB C.</strong><span>3D Artist</span></li>
            <li className="reveal"><span className="label red">ART</span><strong>LUNA C.</strong><span>3D Artist</span></li>
            <li className="reveal"><span className="label red">AUDIO</span><strong>IAN R.</strong><span>Sound Designer</span></li>
          </ul>
          <div className="star-rule" aria-hidden="true"><span>★</span></div>
          <div className="cols-2">
            <div className="reveal"><h3 className="label cyan">STRUCTURE</h3><p>Rev-share core team. Founder-led, aligned incentives. CA LLC.</p></div>
            <div className="reveal"><h3 className="label cyan">PIPELINE</h3><p>One of three Kato.8 titles. Shipping experience across the team.</p></div>
          </div>
          <p className="tag mono">HEADCOUNT · 9 · MODEL · REV-SHARE</p>
        </div>
      </section>

      <section id="bracket" data-n="11" data-label="Roadmap">
        <div className="wrap">
          <header className="frame-head"><span className="gold">11 · ROADMAP</span><span className="red">TOURNAMENT BRACKET</span><span className="gold">STAGE 11 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE BRACKET</h2>
          <p className="headline reveal">Studio is real. <span className="gold">GDD is at v3.1. The slice is in flight.</span></p>
          <ol className="timeline">
            <li className="done reveal"><span className="label gold">★ DONE</span><p><strong>Studio setup.</strong> CA LLC, bank, tools.</p></li>
            <li className="done reveal"><span className="label gold">★ IN PROGRESS</span><p><strong>Vertical slice.</strong> Stage 1, 6 objectives, scar-weld system.</p></li>
            <li className="next reveal"><span className="label cyan">M0–6 · POST-FUND</span><p><strong>Production ramp.</strong> Steam page. Trailer. Marketing kickoff.</p></li>
            <li className="next reveal"><span className="label cyan">M7–14</span><p><strong>Launch roster build.</strong> 10–12 stages, bonus arenas, closed beta.</p></li>
            <li className="final reveal"><span className="label red">M18 · LAUNCH</span><p><strong>1.0 on Steam.</strong> DLC packs and console SKUs to follow.</p></li>
          </ol>
          <div className="vs-rule high" aria-hidden="true"><span>HIGH SCORE</span></div>
          <div className="cols-4 boxes">
            <div className="box reveal"><span className="label cyan">CA LLC</span><strong>★</strong><p>Filed and active</p></div>
            <div className="box reveal"><span className="label cyan">CORE TEAM</span><strong>8</strong><p>Signed on rev-share</p></div>
            <div className="box reveal"><span className="label cyan">GDD</span><strong>V3.1</strong><p>Vertical slice spec</p></div>
            <div className="box reveal"><span className="label cyan">PERFORMANCE</span><strong className="cyan">60FPS</strong><p>on GTX 1060-class hardware</p></div>
          </div>
          <p className="pipeline mono gold reveal">STAGE PIPELINE · PROP CALLOUT SHEET · ASSET KITS PER ARENA</p>
          <p className="tag mono">CRITICAL PATH · SLICE → BETA → LAUNCH</p>
        </div>
      </section>

      <section id="ask" data-n="12" data-label="The Ask">
        <div className="wrap">
          <header className="frame-head"><span className="gold">12 · THE ASK</span><span className="red">INSERT COIN TO CONTINUE</span><span className="gold">STAGE 12 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>THE ASK</h2>
          <p className="ask-total reveal">$XXX,XXX</p>
          <p className="headline reveal"><span className="gold">18</span> months. Full build. Shipped.</p>
          <div className="ask">
            <div className="reveal table-wrap">
              <h3 className="label cyan">BUDGET SCENARIOS — BIG BOSS CLEANUP</h3>
              <table className="data grid4">
                <colgroup><col className="c1" /><col /><col /><col className="c4" /></colgroup>
                <thead><tr><th>Scenario</th><th className="num">Team</th><th className="num">Overhead</th><th className="num">Total</th></tr></thead>
                <tbody>
                  <tr><td className="scn">12 <span className="long">months</span><span className="short">mo</span></td><td className="num">$XXX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td className="scn">15 <span className="long">months</span><span className="short">mo</span></td><td className="num">$XXX,XXX</td><td className="num">$XX,XXX</td><td className="num">$XXX,XXX</td></tr>
                  <tr className="hot"><td className="scn">18 <span className="long">months · full build</span><span className="short">mo<small>full build</small></span></td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td><td className="num">$XXX,XXX</td></tr>
                </tbody>
              </table>
            </div>
            <div className="reveal table-wrap">
              <h3 className="label cyan">18-MONTH USE OF FUNDS</h3>
              <table className="data grid4 funds">
                <colgroup><col className="c1" /><col /><col /><col className="c4" /></colgroup>
                <thead><tr><th>Category</th><th className="notes" colSpan="2">Notes</th><th className="num">USD</th></tr></thead>
                <tbody>
                  <tr><td>Team compensation</td><td className="notes" colSpan="2">8-person 3D team, market-rate equivalent</td><td className="num">$XXX,XXX</td></tr>
                  <tr><td>Software &amp; tools</td><td className="notes" colSpan="2">Unreal, Maya, Adobe, Perforce, AWS, Jira</td><td className="num">$XX,XXX</td></tr>
                  <tr><td>Production</td><td className="notes" colSpan="2">QA, freelance, VO, Steam platform fee</td><td className="num">$X,XXX</td></tr>
                  <tr><td>Legal / admin</td><td className="notes" colSpan="2">CA LLC filing, CPA, rev-share contracts</td><td className="num">$X,XXX</td></tr>
                  <tr><td>Marketing</td><td className="notes" colSpan="2">Trailer, capsule art, social — XX% of team cost</td><td className="num">$XX,XXX</td></tr>
                  <tr className="hot"><td>Overhead subtotal</td><td className="notes" colSpan="2">Studio ops + production, 18 months</td><td className="num">$XXX,XXX</td></tr>
                </tbody>
                <tfoot><tr><td colSpan="3">TOTAL ASK</td><td className="num">$XXX,XXX</td></tr></tfoot>
              </table>
            </div>
            <div className="cols-2">
              <div className="reveal table-wrap">
                <h3 className="label cyan">DEAL TERMS</h3>
                <table className="data terms">
                  <tbody>
                    <tr><td>Investment (18-month build)</td><td className="num">$XXX,XXX</td></tr>
                    <tr><td>Investor rev-share</td><td className="num gold">XX%</td></tr>
                    <tr><td>Founder retains</td><td className="num">XX%</td></tr>
                    <tr><td>Team rev-share</td><td className="num">XX%</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="panel reveal">
                <h3 className="label cyan">BREAK-EVEN — $XX.XX PRICE POINT</h3>
                <p>Net per unit is $XX.XX after the 30% Steam cut and the XX% investor rev-share. Break-even lands at ~XXK units on the 12-month budget, ~XXK at 15 months, and ~XXK on the full 18-month build.</p>
              </div>
            </div>
          </div>
          <p className="tag mono">RAISE · $XXX.XK · TERM · 18 MONTHS · REV-SHARE · XX%</p>
        </div>
      </section>

      <section id="close" data-n="13" data-label="Why Now">
        <div className="wrap">
          <header className="frame-head"><span className="gold">13 · CLOSING</span><span className="red">PERFECT · K.O.</span><span className="gold">STAGE 13 / 13</span></header>
          <h2 className="kicker"><i className="play" aria-hidden="true"></i>WHY NOW</h2>
          <p className="headline big reveal">The cleaning sim has proven its audience.<br /><span className="gold">Now we give it a stage worth fighting for.</span></p>
          <div className="cols-3 closers">
            <div className="panel tabbed panel-red reveal"><span className="tab tab-red mono">01</span><h3 className="label red">CLEAR DESIGN</h3><p>A v3.1 vertical-slice spec. 6 objectives, 20–30-minute session, 10–12 stages at launch.</p></div>
            <div className="panel tabbed panel-gold reveal"><span className="tab tab-gold mono">02</span><h3 className="label gold">CLEAR ROSTER</h3><p>8-person rev-share studio. CA LLC. Aligned incentives. Shipping experience.</p></div>
            <div className="panel tabbed panel-cyan reveal"><span className="tab tab-cyan mono">03</span><h3 className="label cyan">CLEAR ASK</h3><p>$XXX,XXX over 18 months at XX% rev-share. Full roster shipped, DLC on the roadmap.</p></div>
          </div>
          <p className="continue reveal"><span aria-hidden="true">★</span> CONTINUE? <span aria-hidden="true">★</span></p>
          <p className="tag mono center">EOF · BBC.PITCH</p>
        </div>
      </section>

      </main>

      <footer className="foot mono">
        <img src={asset('/assets/sandbox/last-light/kato8-logo.png')} alt="" width="28" height="28" />
        <span className="gold">KATO.8 STUDIOS · BIG BOSS CLEANUP · AUGUST 2026</span>
        <span className="dim">Design preview · figures are placeholders</span>
      </footer>
    </div>
  )
}
