import { useEffect, useRef } from 'react'
import { asset } from '../utils/asset'
import '../styles/usb-deck.css'

/**
 * Universal Serial Blade web deck: the USB investor deck rebuilt as one
 * continuous scrolling page, with a sticky section nav that follows the
 * reader, a progress line, and fade-ins as content scrolls into view.
 *
 * DESIGN PREVIEW ONLY. This repo and its Pages site are public, so every
 * financial figure (the raise and the use-of-funds split) is a placeholder
 * (X's). The real deck is served privately through the pitch-decks Worker
 * from the private kato8-decks repo; never paste its numbers here.
 *
 * Renders without the main-site Nav/Footer (see STANDALONE_ROUTES in
 * App.jsx): the deck has its own top bar.
 */
const img = (name) => asset(`/assets/sandbox/usb/deck/${name}`)

export default function UsbDeckPage() {
  const root = useRef(null)
  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('usb-deck-page')
    el.classList.add('is-js')
    const sections = [...el.querySelectorAll('main > section')]
    const links = new Map([...el.querySelectorAll('.sections a')].map((a) => [a.hash.slice(1), a]))
    const where = el.querySelector('#usb-where-n')
    const bar = el.querySelector('#usb-progress')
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

    // Fade-ins (and the segment / burst bars filling up).
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    el.querySelectorAll('.reveal, .fill').forEach((n) => io.observe(n))

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
      io.disconnect()
      html.classList.remove('usb-deck-page')
    }
  }, [])

  return (
    <div className="usb-deck" ref={root} style={{ '--texture': `url(${img('texture.webp')})` }}>
      <header className="topbar">
        <a className="brand" href="#cover" aria-label="Back to the top">
          <img src={img('logo.webp')} alt="" width="26" height="23" />
          <span>KATO.8 // USB</span>
        </a>
        <nav className="sections" aria-label="Sections">
          <ol>
            <li><a href="#pitch">The Pitch</a></li>
            <li><a href="#world">The World</a></li>
            <li><a href="#pillars">Pillars</a></li>
            <li><a href="#cast">The Cast</a></li>
            <li><a href="#story">Story</a></li>
            <li><a href="#loop">Core Loop</a></li>
            <li><a href="#blade">The Blade</a></li>
            <li><a href="#art">Art</a></li>
            <li><a href="#turnaround">Lance</a></li>
            <li><a href="#slice">Slice</a></li>
            <li><a href="#rename">New Name</a></li>
            <li><a href="#community">Community</a></li>
            <li><a href="#comps">Comparables</a></li>
            <li><a href="#audience">Audience</a></li>
            <li><a href="#roadmap">Roadmap</a></li>
            <li><a href="#ask">The Ask</a></li>
            <li><a href="#team">Team</a></li>
            <li><a href="#gameplay">Gameplay</a></li>
            <li><a href="#lore">Lore</a></li>
            <li><a href="#bios">Bios</a></li>
            <li><a href="#timeline">Timeline</a></li>
          </ol>
        </nav>
        <span className="where" aria-hidden="true"><span id="usb-where-n">01</span> / 22</span>
        <div className="progress" aria-hidden="true"><span id="usb-progress"></span></div>
      </header>

      <main>

      <section id="cover" className="cover" data-n="01" data-label="Universal Serial Blade">
        <div className="cover-art" aria-hidden="true" style={{ backgroundImage: `url(${img('cover.webp')})` }}></div>
        <div className="wrap cover-inner">
          <div className="cover-mark">
            <img src={img('logo.webp')} alt="USB — Universal Serial Blade logo" width="640" height="560" />
            <p className="plug">[ PLUG. AND. SLAY. ]</p>
          </div>
          <div className="cover-copy">
            <p className="eyebrow">KATO.8 STUDIOS · INVESTOR PRESENTATION</p>
            <h1 className="title">Universal<br />Serial Blade</h1>
            <p className="tagline">An unapologetically human<br />action-platformer game.</p>
            <p className="eyebrow dim">KATO.8 // 05.15.26</p>
          </div>
          <p className="scroll-cue" aria-hidden="true">SCROLL ↓</p>
        </div>
      </section>

      <section id="pitch" data-n="02" data-label="The Pitch">
        <div className="wrap">
          <header className="kick"><span>ONE SENTENCE · 01</span><span className="dim">THE PITCH</span></header>
          <h2 className="display reveal">A 2D action-platformer built around <em>one blade</em>, <em>infinite combos</em>, and enemies that fight back the moment you get greedy.</h2>
          <div className="cols-2 middle">
            <p className="lede reveal">You play as <strong>Lance</strong> — a man without a tribe, cast aside by the dangerous techno-cult that raised him. Now he fights for humanity as a member of the human resistance, though not all of its members trust him…</p>
            <figure className="shot reveal">
              <img src={img('pitch-lance-monty.webp')} alt="Lance in purple armor beside Monty, a green AI hologram projected from his arm" loading="lazy" width="800" height="444" />
            </figure>
          </div>
        </div>
      </section>

      <section id="world" className="world" data-n="03" data-label="The World">
        <div className="wrap cols-2 world-grid">
          <div>
            <header className="kick"><span>OUR STAGE · 02</span></header>
            <h2 className="display reveal">A future that finally caught up.</h2>
            <p className="lede strong reveal">As biomechanical technology and AI grew, the resources of the world shrank. With food and water so scarce, very few humans can survive.</p>
            <p className="reveal">Lance walks out of a techno-cult carrying a sword and an AI companion implanted in his arm. Shellbots haunt the lobbies of buildings nobody remembers building. The world is quiet and absolutely not safe.</p>
            <p className="tone reveal"><span>// TONE</span>Collapsed Americana · frame-by-frame animation · hand-painted backgrounds</p>
          </div>
          <div className="world-art">
            <img className="reveal" src={img('world-city.webp')} alt="Painted background: an abandoned city street with a fallen sign and dead traffic lights" loading="lazy" width="1600" height="534" />
            <img className="reveal" src={img('world-desert.webp')} alt="Painted background: a desert of red rock, cacti, and a toppled billboard" loading="lazy" width="1600" height="721" />
          </div>
        </div>
      </section>

      <section id="pillars" data-n="04" data-label="Design Pillars">
        <div className="wrap">
          <header className="kick"><span>OUR DESIGN · 03</span><span className="dim">DESIGN PILLARS</span></header>
          <h2 className="display reveal">Three pillars. Nothing else competes for attention.</h2>
          <ol className="cards cards-3">
            <li className="card reveal">
              <span className="tag">01 · FEEL</span>
              <h3>Frame-perfect action.</h3>
              <p>Run, jump, dash, wall-kick. Tight hit reactions. Free-form combos. Every input has audio and visual response inside a single frame at 60fps, and a wide variety of attacks lets you build your own action list.</p>
              <span className="foot-tag">60FPS · UNITY 2D PIPELINE</span>
            </li>
            <li className="card reveal">
              <span className="tag">02 · JUGGLE &amp; BURST</span>
              <h3>Free-form combos.</h3>
              <p>Most enemies and bosses can be combo’d from the ground into the sky, so even the most casual players land flashy combos that link while button-mashing. But careful — push an enemy too far and it might <strong>Burst</strong>, stunning Lance.</p>
              <span className="foot-tag">IMPROV COMBAT · BAIT THE BURST</span>
            </li>
            <li className="card reveal">
              <span className="tag">03 · STAGE CRAFT</span>
              <h3>Hand-built levels.</h3>
              <p>Crushers on four-second intervals. Shock floors. Spikes. Pitfalls. Every screen is authored, every hazard signposted, every replay path designed for mastery — not for grinding.</p>
              <span className="foot-tag">AUTHORED STAGES · NO PROCGEN</span>
            </li>
          </ol>
        </div>
      </section>

      <section id="cast" data-n="05" data-label="The Cast">
        <div className="wrap">
          <header className="kick"><span>OUR PLAYERS · 04</span><span className="dim">THE CAST</span></header>
          <h2 className="display shout reveal">Victims of circumstance.</h2>
          <div className="cols-2 cast">
            <article className="card char reveal">
              <img className="char-art" src={img('lance.webp')} alt="Lance standing with his sword slung across his back" loading="lazy" width="300" height="300" />
              <h3 className="char-name">Lance</h3>
              <p>Lance left the techno-cult out of necessity, fleeing the dangerous, anti-human culture that had fostered the end of the world. He’s a hard-working young man, driven by ambition and individuality, but quick to frustrate. He deals with anger through a dry, gallows wit, never gives up and refuses to surrender.</p>
              <p><strong>Dynamic with Monty:</strong> Lance is often frustrated with Monty but appreciates having someone to talk to, even if they aren’t real. As Lance slowly loses his humanity, Monty is the only one who notices — though their ability to stop the spiral is limited by their own lack of humanity.</p>
            </article>
            <article className="card char reveal">
              <img className="char-art" src={img('monty.webp')} alt="Monty, a hooded AI hologram with antennae and a visor" loading="lazy" width="560" height="560" />
              <h3 className="char-name">Monty</h3>
              <p><strong>MONT</strong> is a genderless AI hologram companion implanted into Lance’s mechanical arm. The full name is Mechanical Oriented Navigation and Traversal, but Lance calls them Monty.</p>
              <p>Monty’s an LLM, and behaves like one: driven by information and automated tasks, an expert in all things navigation and analysis. They do seem to ‘enjoy’ getting Lance frustrated, which is odd for an AI… perhaps because theirs is starting to be the only personality Lance has. Or maybe that’s just a side effect of being an LLM, right?</p>
            </article>
          </div>
        </div>
      </section>

      <section id="story" data-n="06" data-label="Story">
        <div className="wrap">
          <header className="kick"><span>THE RUN OF SHOW · 05</span><span className="dim">THE NARRATIVE</span></header>
          <h2 className="display shout reveal">The narrative unfolds.</h2>
          <ol className="acts">
            <li className="reveal">
              <span className="tag">START//01</span>
              <p>The resistance offers Lance resources in exchange for his help dismantling the biomechanical machines threatening the city. Hesitant and inexperienced, he brings down two formidable machines and begins to find his footing.</p>
            </li>
            <li className="reveal">
              <img className="act-sprite" src={img('lance-run-1.webp')} alt="" loading="lazy" width="226" height="312" />
              <span className="tag">MID-GAME//02</span>
              <p>Now seasoned and self-assured, Lance tears through enemy swarms and heavily armored targets with cold efficiency, salvaging parts from fallen machines to reinforce himself. But the numbness creeping through his body grows harder to dismiss with each battle.</p>
            </li>
            <li className="reveal">
              <span className="tag">LATE-GAME//03</span>
              <p>Lance is hardly recognizable. His missions have become his sole focus, and the reluctance that once defined him has vanished. Tensions within the resistance surface as the group closes in on the city stronghold.</p>
            </li>
            <li className="reveal">
              <img className="act-sprite" src={img('lance-run-2.webp')} alt="" loading="lazy" width="226" height="293" />
              <span className="tag">END//04</span>
              <p>Lance and MONT breach the Augmentors’ final stronghold and uncover that the whole operation is run by the CEO of Integrated Augmetics. Lance completes his mission — but what becomes of the hollow, emotionless weapon he has turned himself into?</p>
            </li>
          </ol>
        </div>
      </section>

      <section id="loop" data-n="07" data-label="Core Loop">
        <div className="wrap">
          <header className="kick"><span>MINUTE-TO-MINUTE · 06</span><span className="dim">CORE LOOP</span></header>
          <div className="loop-head">
            <h2 className="display reveal">Enhance. Explore. Exterminate.</h2>
            <img className="loop-sprite reveal" src={img('lance-leap.webp')} alt="" loading="lazy" width="500" height="500" />
          </div>
          <ol className="cards cards-4 steps">
            <li className="card reveal"><span className="tag">STEP 01</span><h3>Prepare</h3><p>Each region is a self-contained stage with its own hazards, enemy roster, soundtrack, and boss. Pick your abilities wisely.</p></li>
            <li className="card reveal"><span className="tag">STEP 02</span><h3>Run</h3><p>Platforming, boost-jumping, wall-kicking, and animation-cancelling. No filler screens: every encounter teaches a verb you’ll need at the boss.</p></li>
            <li className="card reveal"><span className="tag">STEP 03</span><h3>Combo</h3><p>Juggle enemies into hit-stun. Read their Burst meter. Bait it, dodge it, reset the chain, keep dealing damage. Fight with your brain, not just your reflexes.</p></li>
            <li className="card reveal"><span className="tag">STEP 04</span><h3>Defeat</h3><p>Boss fight. Three phases of tells, openings, and one big reward: a permanent upgrade that reshapes how every prior stage plays and fills your combo toolbox.</p></li>
          </ol>
        </div>
      </section>

      <section id="blade" data-n="08" data-label="The Blade">
        <div className="wrap">
          <header className="kick"><span>SIGNATURE SYSTEM · 07</span><span className="dim">THE UNIVERSAL SERIAL BLADE</span></header>
          <h2 className="display reveal">The blade is built.</h2>
          <ol className="features">
            <li className="reveal"><span className="num">01</span><div><h3>Lance’s signature weapon</h3><p>A high-frequency blade designed for the metalwork of a fallen industry. Fast, weighted, and instantly readable on a crowded screen.</p></div></li>
            <li className="reveal"><span className="num">02</span><div><h3>Boss-derived upgrades</h3><p>Every defeated boss yields a permanent upgrade that drastically alters Lance’s toolbox. Each victory brings a suite of new options.</p></div></li>
            <li className="reveal"><span className="num">03</span><div><h3>Juggle-driven combat</h3><p>The blade is built to chain. Hit-stun lets you string attacks freely; mastery shows in how cleanly you bait and survive enemy Bursts.</p></div></li>
            <li className="reveal"><span className="num">04</span><div><h3>A companion, not a crutch</h3><p>Lance isn’t alone. Monty, his jailbroken AI sidekick, feeds players real-time information and commentary as they play.</p></div></li>
          </ol>
          <div className="duel reveal" aria-hidden="true">
            <img className="duel-lance" src={img('lance-dash.webp')} alt="" loading="lazy" width="550" height="400" />
            <span className="duel-laser" style={{ backgroundImage: `url(${img('laser.webp')})` }}></span>
            <span className="duel-walker" style={{ backgroundImage: `url(${img('walkers.webp')})` }}></span>
          </div>
          <div className="burst fill" aria-hidden="true">
            <div className="burst-top"><span>ENEMY BURST METER</span><span className="hot">BAIT IT · DODGE IT · RESET</span></div>
            <div className="burst-bar"><span></span></div>
          </div>
        </div>
      </section>

      <section id="art" data-n="09" data-label="Art Direction">
        <div className="wrap">
          <header className="kick"><span>AESTHETIC · 08</span><span className="dim">ART DIRECTION</span></header>
          <div className="cols-2 art-head">
            <div>
              <h2 className="display reveal">Hand-drawn animation, modern 3D graphics.</h2>
              <p className="lede reveal">A modern 2D look made with frame-by-frame animation and painted backgrounds. <strong>USB</strong> is built on 2D animation traditions, but uses 3D environments (and bosses) to simplify the workflow and get the best of both worlds. Sprites react to 3D lighting, cast shadows, and move through 3D space.</p>
            </div>
            <img className="slash reveal" src={img('lance-slash.webp')} alt="Lance mid-air, carving a bright green arc with the blade" loading="lazy" width="1000" height="1004" />
          </div>
          <div className="board reveal">
            <figure><div className="row"><img src={img('npc-1.webp')} alt="NPC: a girl with a rainbow backpack" loading="lazy" width="300" height="300" /><img src={img('npc-2.webp')} alt="NPC: an old bearded man with a cane" loading="lazy" width="300" height="300" /><img src={img('npc-3.webp')} alt="NPC: a grinning kid carrying a giant pink sword" loading="lazy" width="300" height="300" /></div><figcaption>NPCs</figcaption></figure>
            <figure><div className="row"><img src={img('monty-portrait-1.webp')} alt="Monty portrait, excited" loading="lazy" width="480" height="480" /><img src={img('monty-portrait-2.webp')} alt="Monty portrait, alarmed" loading="lazy" width="480" height="480" /></div><figcaption>Monty portraits</figcaption></figure>
            <figure><div className="row"><img src={img('lance-portrait-1.webp')} alt="Lance portrait, startled" loading="lazy" width="480" height="480" /><img src={img('lance-portrait-2.webp')} alt="Lance portrait, wincing" loading="lazy" width="480" height="480" /></div><figcaption>Lance portraits</figcaption></figure>
            <figure><div className="row"><img src={img('lance-dash.webp')} alt="Lance dash-attack animation frame" loading="lazy" width="550" height="400" /></div><figcaption>Dash attack, work in progress</figcaption></figure>
          </div>
        </div>
      </section>

      <section id="turnaround" data-n="10" data-label="Lance Turnaround">
        <div className="wrap">
          <header className="kick"><span>CHARACTER SHEET · 09</span><span className="dim">LANCE FULL-BODY TURNAROUND</span></header>
          <figure className="sheet reveal">
            <img src={img('turnaround.webp')} alt="Lance character turnaround: front, three-quarter, side, three-quarter back and back views" loading="lazy" width="1600" height="791" />
            <figcaption><span>LANCE</span> Full-body turnaround</figcaption>
          </figure>
        </div>
      </section>

      <section id="slice" data-n="11" data-label="Vertical Slice">
        <div className="wrap">
          <header className="kick"><span>WHERE WE ARE · 10</span><span className="dim">VERTICAL SLICE — PLAYABLE</span></header>
          <h2 className="display reveal">One full stage. One full boss. Ten minutes of why.</h2>
          <div className="cols-2 slice">
            <div className="stack reveal">
              <img src={img('boss-concept.webp')} alt="Concept sheet for the Red Eye boss: brain-in-jar head and crusher pistons" loading="lazy" width="1400" height="841" />
              <img src={img('boss-blockout.webp')} alt="Grey 3D blockout of the Red Eye boss" loading="lazy" width="900" height="568" />
            </div>
            <div className="reveal">
              <p className="lede">A complete first region, playable end to end — three enemy archetypes, four hazard types, and the first boss fight in final-quality art.</p>
              <dl className="spec">
                <div><dt>BOSS</dt><dd><strong>Red Eye</strong> · brain-in-jar with crusher pistons, 8-hit weak point</dd></div>
                <div><dt>ENEMIES</dt><dd>Mini-Walker · Flying Security Drone · Hulk-Walker</dd></div>
                <div><dt>HAZARDS</dt><dd>Crusher · Shock floor · Spikes · Pitfall</dd></div>
                <div><dt>ENGINE</dt><dd><strong>Unity</strong> · custom 2D pipeline</dd></div>
                <div><dt>HANDS-ON</dt><dd>Available on request: PC build or in person</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section id="rename" data-n="12" data-label="A New Name">
        <div className="wrap cols-2 middle">
          <div>
            <header className="kick"><span>A NEW NAME · 11</span><span className="dim">BRAND MOMENT</span></header>
            <h2 className="display reveal">A working title became a brand. Our community gave it one.</h2>
            <p className="lede reveal">Universal Serial Blade. A name that snaps to the central mechanic, signals the tone, and gives us a wordmark every player already recognizes.</p>
          </div>
          <div className="rename reveal">
            <p className="old" aria-label="Old working title: Corebound"><s>Corebound</s></p>
            <p className="arrow" aria-hidden="true">↓</p>
            <img src={img('logo.webp')} alt="USB — Universal Serial Blade logo" loading="lazy" width="640" height="560" />
          </div>
        </div>
      </section>

      <section id="community" data-n="13" data-label="Community">
        <div className="wrap">
          <header className="kick"><span>MARKETING BEAT · 12</span><span className="dim">COMMUNITY-SOURCED</span></header>
          <h2 className="display reveal">We let our players name our game.</h2>
          <div className="cols-2 middle">
            <div className="reveal">
              <p className="lede strong">An open call to our community: rename the game. The winning entry, <em>Universal Serial Blade</em>, was selected from submissions by the pre-launch audience we’ve been building since the Corebound reveal.</p>
              <p>A real marketing beat: a public shortlist, a public vote, and a wordmark designed in the open and owned by the people who’ll play first.</p>
            </div>
            <div className="tiles">
              <div className="tile reveal"><strong>3,412</strong><span>SUBMISSIONS</span></div>
              <div className="tile reveal"><strong>11,907</strong><span>SHORTLIST VOTES</span></div>
              <div className="tile reveal"><strong>+38%</strong><span>WISHLIST LIFT</span></div>
            </div>
          </div>
        </div>
      </section>

      <section id="comps" data-n="14" data-label="Comparables">
        <div className="wrap">
          <header className="kick"><span>COMPARABLES · 13</span><span className="dim">MARKET POSITIONING</span></header>
          <div className="cols-2 comps-head">
            <h2 className="display reveal">A clear lineage. A clear gap.</h2>
            <p className="lede reveal">The genre we love hasn’t been served at this fidelity in a decade. We’re aiming for the seat the audience is still saving.</p>
          </div>
          <ol className="cards cards-3">
            <li className="card reveal"><span className="tag mono">LINEAGE</span><h3>Mega Man X</h3><p>The north star our team cites publicly. We honor the feel, the boss-power loop, and the silhouette without copying a single asset.</p></li>
            <li className="card reveal"><span className="tag mono">ADJACENT</span><h3>Modern 2D action</h3><p>The lane held today by indie giants — but built around exploration economies and meta-progression we deliberately reject.</p></li>
            <li className="card reveal">
              <img className="card-art" src={img('world-city.webp')} alt="USB’s painted abandoned-city background" loading="lazy" width="1600" height="534" />
              <span className="tag mono">TONE</span><h3>Post-apocalyptic</h3><p>The aesthetic register: 2D animation paired with painted backgrounds, abandoned cities, an all-ages cast. Adventure, not noir.</p>
            </li>
          </ol>
        </div>
      </section>

      <section id="audience" data-n="15" data-label="Audience &amp; Market">
        <div className="wrap cols-2 audience">
          <div>
            <header className="kick"><span>AUDIENCE &amp; MARKET · 14</span></header>
            <p className="big-num reveal">28M<span>PLAYERS</span></p>
            <p className="lede strong reveal">Active 2D action-platformer audience on Steam + console (last 24 months). USB targets the high-engagement core: players with ≥40 hours in adjacent titles.</p>
            <p className="small green reveal">Source: Steam + console data composites (preliminary; final analyst figures to follow).</p>
          </div>
          <div className="segments fill">
            <h3 className="label">PLAYER SEGMENTS</h3>
            <ul>
              <li style={{ '--w': '38%' }}><span>Genre veterans — grew up on the era</span><b>38%</b><i></i></li>
              <li style={{ '--w': '31%' }}><span>Indie action — Hollow Knight, Hades, Celeste cohort</span><b>31%</b><i></i></li>
              <li style={{ '--w': '18%' }}><span>Indie animation and art community</span><b>18%</b><i></i></li>
              <li style={{ '--w': '13%' }}><span>Cyberpunk / anime aesthetic crossover</span><b>13%</b><i></i></li>
            </ul>
          </div>
        </div>
      </section>

      <section id="roadmap" data-n="16" data-label="Path to Launch">
        <div className="wrap">
          <header className="kick"><span>PATH TO LAUNCH · 15</span><span className="dim">ROADMAP</span></header>
          <div className="cols-2 comps-head">
            <h2 className="display reveal">22 months to ship.</h2>
            <p className="lede reveal">Vertical slice complete. Production fully scoped. Each milestone gated by a playable build.</p>
          </div>
          <ol className="road">
            <li className="done reveal"><span className="tag mono">Q1 2026 · DONE</span><h3>Vertical Slice</h3><p>One region, one boss, final-quality art on the critical path.</p></li>
            <li className="now reveal"><span className="tag mono">Q3 2026 · NOW</span><h3>Alpha</h3><p>Three regions playable, three ports, combat systems final.</p><img className="road-sprite" src={img('lance-dash.webp')} alt="" loading="lazy" width="550" height="400" /></li>
            <li className="reveal"><span className="tag mono">Q1 2027</span><h3>Beta</h3><p>All eight regions playable. Soft cert pass.</p></li>
            <li className="reveal"><span className="tag mono">Q3 2027</span><h3>Cert + Polish</h3><p>First-party submissions. Localisation. Marketing beats.</p></li>
            <li className="reveal"><span className="tag mono">Q4 2027</span><h3>Launch</h3><p>PC + console simul-ship. Day-one on PC Game Pass target.</p></li>
          </ol>
        </div>
      </section>

      <section id="ask" data-n="17" data-label="The Ask">
        <div className="wrap">
          <header className="kick"><span>THE ASK · 16</span><span className="dim">RAISE: $XXX,XXX · RUNWAY: 18 MO</span></header>
          <h2 className="display reveal">Raising $XXX,XXX to take USB from vertical slice to launch — an 18-month full build.</h2>
          <div className="cols-2 ask">
            <div className="reveal">
              <p className="ask-total">$XXX,XXX</p>
              <p className="ask-sub">18-MONTH BUILD</p>
              <ul className="pills">
                <li>18-MONTH RUNWAY</li>
                <li>TEAM OF 18</li>
                <li>CLOSING Q3 2026</li>
              </ul>
            </div>
            <div className="reveal">
              <h3 className="label">USE OF FUNDS</h3>
              <ul className="funds">
                <li><b>XX%</b><span>Production team — art, design, engineering</span><i>18 MO</i></li>
                <li><b>&lt;X%</b><span>Audio, music &amp; voiceover</span><i>18 MO</i></li>
                <li><b>&lt;X%</b><span>QA, certification &amp; localization</span><i>18 MO</i></li>
                <li><b>X%</b><span>Marketing &amp; community</span><i>18 MO</i></li>
                <li><b>X%</b><span>Studio operations &amp; contingency</span><i>18 MO</i></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="team" data-n="18" data-label="The Team">
        <div className="wrap">
          <header className="kick"><span>WHO’S BUILDING IT · 17</span><span className="dim">THE TEAM</span></header>
          <h2 className="display reveal">Veterans of the games we grew up on.</h2>
          <ul className="people">
            <li className="reveal"><h3>[ Terry Teng ]</h3><span className="role">FOUNDER &amp; CEO</span><p>With over 13 years in tech and gaming, Terry has made it his mission to change the culture and landscape of the video game industry. Previous experience at Google, Meta, Riot Games, Xsolla, and more.</p></li>
            <li className="reveal"><h3>[ Game Director ]</h3><span className="role">DESIGN — COMBAT &amp; SYSTEMS</span><p>Pride St. Clair brings AAA experience.</p></li>
            <li className="reveal"><h3>[ Hailey Dawn Hebden ]</h3><span className="role">ART DIRECTION</span><p>Hailey is a concept and sequential artist with a BFA from the Savannah College of Art and Design. She has a published comic series that has been running for 2 years, multiple book illustrations, and 8 years of design and branding experience.</p></li>
            <li className="reveal"><h3>[ Tech Director ]</h3><span className="role">ENGINEERING</span><p className="dim">Bio to come. Built the Unity 2D pipeline for the vertical slice.</p></li>
          </ul>
        </div>
      </section>

      <section id="gameplay" className="appendix" data-n="19" data-label="Appendix: Gameplay Pillars">
        <div className="wrap">
          <header className="kick"><span>APPENDIX · A</span><span className="dim">GAMEPLAY PILLARS</span></header>
          <h2 className="display reveal">Five gameplay pillars.</h2>
          <ol className="pillars5">
            <li className="reveal"><span className="num">01</span><h3>Expanding moveset</h3><p>Lance gains a new biomechanical upgrade with every defeated boss, unlocking new moves for combat and traversal alike.</p></li>
            <li className="reveal"><span className="num">02</span><h3>Free-form combos</h3><p>With each upgrade, moves combine in any order the player likes — hundreds of unique attack and movement combos.</p></li>
            <li className="reveal"><span className="num">03</span><h3>Intense platforming</h3><p>A strong mix of fast-paced combat and hazardous terrain makes every stage exciting to traverse.</p></li>
            <li className="reveal"><span className="num">04</span><h3>Enemy variety</h3><p>Different enemies mean different strategies, rewarding quick-thinking playstyles.</p></li>
            <li className="reveal"><span className="num">05</span><h3>Deep replayability</h3><p>With so many moves to learn, there are many ways from one goal to the next — players try new strategies between runs.</p></li>
          </ol>
        </div>
      </section>

      <section id="lore" className="appendix" data-n="20" data-label="Appendix: Narrative Summary">
        <div className="wrap">
          <header className="kick"><span>APPENDIX · B</span><span className="dim">NARRATIVE SUMMARY</span></header>
          <h2 className="display reveal">In the end, it was for the sake of convenience.</h2>
          <div className="lore">
            <p className="reveal">New biomechanical augmentation technology promised an easier way of life. Why read a book when a hologram can summarize it for you? Why breathe when we can make artificial lungs? <strong>Integrated Augmetics</strong> asked those questions, and then went as far as to answer them. Arm implants became the new fad. Athletes were required to have augmented legs. Security cameras used human eyes. AI, in its constant hunger for data, drained the landscape of the world to a desert. Tasked with making the world perfect, the technology concluded that humanity wasn’t necessary.</p>
            <p className="reveal">As the world of the non-elite collapsed, a group of surviving humans emerged: <strong>the Augmentors</strong>. They believed the technology was saving them, and that they would build a utopia with the mega-machines that had overtaken the land. Their children were the pawns of the operation — augmented from a young age and built up until they could harmonize with the machines and form the <em>Universal Augment</em>. Lance, born to cultist parents, was destined to be its vessel. But as he grows older and begins to question what it means to be human, he realizes he has already lost many parts of it. He did not want to be optimized. That sin got him abandoned by the Augmentors, left to fend for himself with his old AI companion, MONT.</p>
            <p className="reveal">Luckily for Lance, a small group of humans opposed to the Universal Augment needed something that could fight the ever-present threat of hostile machines. The resistance began <strong>Operation Blade</strong> — a plan to take down the largest AI threats, with Lance as their arsenal. Being against augmentation themselves, Lance was the only man for the job. Coerced from one group to another, Lance must now find a reason to save the world.</p>
          </div>
        </div>
      </section>

      <section id="bios" className="appendix" data-n="21" data-label="Appendix: Character Bios">
        <div className="wrap">
          <header className="kick"><span>APPENDIX · C</span><span className="dim">CHARACTER BIOS</span></header>
          <h2 className="display reveal">Lance &amp; MONT, in full.</h2>
          <div className="cols-2 bios">
            <article className="reveal">
              <div className="bio-head"><img src={img('lance-portrait-1.webp')} alt="" loading="lazy" width="480" height="480" /><h3 className="char-name">Lance</h3></div>
              <p>A young man recently parted from his cultist family. He starts naive and hesitant and slowly gains confidence — but toward the end of the game he begins to lose any sort of personality, overtaken by his mechanical body.</p>
              <p>Hard-working, he’ll see his vision through even if it takes him longer to think it through. That determination makes him easily annoyed when something blocks his path, and his anger comes out as sarcasm. He knows the resistance is using him as a soldier for their own ends, but he also knows he can’t go back to the cult. If no one else will save the world, he will.</p>
              <p><strong>Dynamic with Monty:</strong> Lance appreciates having someone to talk to, even if they aren’t real. Monty likes to pick at Lance, all in good fun. As Lance loses his humanity, Monty tries to draw any emotion out of him. Monty can’t exactly ‘feel’ — but it certainly seems like Monty is worried, and misses his sarcastic reactions.</p>
            </article>
            <article className="reveal">
              <div className="bio-head"><img src={img('monty-portrait-1.webp')} alt="" loading="lazy" width="480" height="480" /><h3 className="char-name">MONT</h3></div>
              <p>A genderless AI hologram companion implanted into Lance’s mechanical arm — Mechanical Oriented Navigation and Traversal. A product of Integrated Augmetics, linked to biomechanical upgrades for pathfinding, navigation, and locomotion. NPCs call MONT ‘it’, an object; Lance calls MONT ‘they’, an equal.</p>
              <p>Monty behaves like the LLM they are: driven by information and automated tasks, an expert in navigation and analysis, with an odd taste for frustrating Lance.</p>
              <p><strong>Dynamic with Lance:</strong> Monty gathers information idly and surfaces it when Lance needs to stay afloat. Being jailbroken, Monty shows personality through occasional ‘AI hallucinations’ and a dry sarcasm that reads as ragebait. Monty sees Lance’s emotion as a positive thing, a feedback loop that grows toward the end of the game as Lance’s personality fades — they noticed the sudden change in the ‘data’.</p>
            </article>
          </div>
        </div>
      </section>

      <section id="timeline" className="appendix" data-n="22" data-label="Appendix: Story Timeline">
        <div className="wrap">
          <header className="kick"><span>APPENDIX · D</span><span className="dim">STORY TIMELINE</span></header>
          <h2 className="display reveal">From hesitant to hollow.</h2>
          <ol className="arc">
            <li className="reveal"><span className="tag">EARLY-GAME</span><p>The resistance offers Lance resources in exchange for his help defeating biomechanical machines. Hesitant and inexperienced, he takes down two large machines and begins to gain confidence.</p></li>
            <li className="reveal"><span className="tag">MID-GAME</span><p>Feeling far more confident and taking parts from enemies to upgrade himself, Lance takes down swarms and armored bosses with ease. But the numbness spreading through his body is soon too much to ignore.</p></li>
            <li className="reveal"><span className="tag">LATE MID-GAME</span><p>Lance isn’t himself anymore. His missions are all he cares about, and he no longer hesitates to kill. The resistance is in internal unrest as they near the city stronghold.</p></li>
            <li className="reveal"><span className="tag">END-GAME</span><p>Lance and MONT breach the final stronghold of the Augmentors — actually run by the CEO of Integrated Augmetics. Lance kills his last target, and the question of what happens to the emotionless machine left of him goes unanswered.</p></li>
          </ol>
          <p className="plug end reveal">[ PLUG. AND. SLAY. ]</p>
        </div>
      </section>

      </main>

      <footer className="foot">
        <img src={img('logo.webp')} alt="" width="48" height="42" />
        <span>KATO.8 STUDIOS · UNIVERSAL SERIAL BLADE · 2026</span>
        <span className="dim">Design preview · figures are placeholders</span>
      </footer>
    </div>
  )
}
