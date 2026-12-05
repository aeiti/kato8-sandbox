import { useEffect, useRef } from 'react'
import { asset } from '../utils/asset'
import '../styles/slide-viewer.css'

/**
 * Demo of the pitch-decks Worker's slide viewer (workers/pitch-decks:
 * src/index.js renders the page, public/viewer.js drives it). Arrow keys,
 * swipe, clicking either side of a slide, and full screen on larger
 * screens; phones get every slide stacked in one scrolling column.
 *
 * DESIGN PREVIEW ONLY. This repo and its Pages site are public, so every
 * financial figure on the slide images is painted over with X
 * placeholders. Real decks are served privately through the Worker; never
 * commit their slide images here.
 *
 * Slides live at public/assets/sandbox/<slug>/slides/<n>.jpg (16:9).
 * Keep this in step with the Worker's viewer when that changes.
 */
const RATIO = 16 / 9

export default function SlideViewer({ title, slug, pages }) {
  const TITLE = title
  const PAGES = pages
  const slide = (n) => asset(`/assets/sandbox/${slug}/slides/${n}.jpg`)

  const root = useRef(null)

  useEffect(() => {
    const el = root.current
    const html = document.documentElement
    html.classList.add('slide-viewer-page')
    const $ = (id) => el.querySelector(`#${id}`)
    const img = $('slide')
    const stage = $('stage')

    const cache = new Map()
    function preload(n) {
      if (n < 1 || n > PAGES || cache.has(n)) return
      const i = new Image()
      i.src = slide(n)
      cache.set(n, i)
    }

    let current = 1
    function show(n) {
      n = Math.min(PAGES, Math.max(1, n))
      current = n
      img.src = slide(n)
      img.alt = `${TITLE}, slide ${n} of ${PAGES}`
      $('count').textContent = `${n} / ${PAGES}`
      $('progress').style.width = `${(n / PAGES) * 100}%`
      $('prev').disabled = n === 1
      $('next').disabled = n === PAGES
      const hash = `#${n}`
      // replaceState: Back leaves the deck instead of stepping through slides.
      if (location.hash !== hash) history.replaceState(history.state, '', hash)
      preload(n + 1)
      preload(n - 1)
      preload(n + 2)
    }
    const go = (d) => show(current + d)

    function fullscreen() {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        ;(document.exitFullscreen || document.webkitExitFullscreen).call(document)
      } else {
        const req = stage.requestFullscreen || stage.webkitRequestFullscreen
        if (req) req.call(stage)
      }
    }
    if (!(stage.requestFullscreen || stage.webkitRequestFullscreen)) $('fs').hidden = true

    // Same breakpoint as the CSS: phones get the stacked scroll view.
    const phone = window.matchMedia('(max-width: 760px)')

    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts)
      return () => target.removeEventListener(type, fn, opts)
    }

    function onKey(e) {
      if (phone.matches || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key
      if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') go(1)
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') go(-1)
      else if (k === 'Home') show(1)
      else if (k === 'End') show(PAGES)
      else if (k === 'f' || k === 'F') fullscreen()
      else return
      e.preventDefault()
    }

    // Swipe on touch screens.
    let x0 = null
    let y0 = null
    function onTouchStart(e) {
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
    }
    function onTouchEnd(e) {
      if (x0 === null) return
      const dx = e.changedTouches[0].clientX - x0
      const dy = e.changedTouches[0].clientY - y0
      x0 = null
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
    }

    // Scroll view: track the slide in view (for the URL and for switching
    // views on rotation), and land on #n when opening a link to a slide.
    const figures = [...el.querySelectorAll('.scroll figure')]
    const scrollTo = (n) => requestAnimationFrame(() => requestAnimationFrame(() => figures[n - 1]?.scrollIntoView({ block: 'start' })))
    const seen = new IntersectionObserver((entries) => {
      if (!phone.matches) return
      for (const e of entries) {
        if (!e.isIntersecting) continue
        current = Number(e.target.dataset.n)
        history.replaceState(history.state, '', `#${current}`)
      }
    }, { threshold: 0.6 })
    figures.forEach((f) => seen.observe(f))

    const fromHash = () => Number(location.hash.slice(1)) || 1
    const offs = [
      on($('prev'), 'click', () => go(-1)),
      on($('next'), 'click', () => go(1)),
      on($('hit-prev'), 'click', () => go(-1)),
      on($('hit-next'), 'click', () => go(1)),
      on($('fs'), 'click', fullscreen),
      on(document, 'keydown', onKey),
      on(stage, 'touchstart', onTouchStart, { passive: true }),
      on(stage, 'touchend', onTouchEnd),
      // A light deterrent only: anyone can still screenshot a slide.
      on(stage, 'contextmenu', (e) => e.preventDefault()),
      on(phone, 'change', () => (phone.matches ? scrollTo(current) : show(current))),
      on(window, 'hashchange', () => (phone.matches ? scrollTo(fromHash()) : show(fromHash()))),
    ]
    show(fromHash())
    if (phone.matches && fromHash() > 1) scrollTo(fromHash())

    return () => {
      offs.forEach((off) => off())
      seen.disconnect()
      html.classList.remove('slide-viewer-page')
    }
  }, [slug, pages, title])

  return (
    <div className="slide-viewer" ref={root}>
      <header>
        <img src={asset('/assets/sandbox/last-light/kato8-logo.png')} alt="Kato.8 Studios" width="91" height="44" />
        <span className="tag">Confidential</span>
      </header>
      <main style={{ '--ratio': RATIO }}>
        <h1>{TITLE}</h1>
        <div className="stage" id="stage">
          <img id="slide" src={slide(1)} alt={`${TITLE}, slide 1 of ${PAGES}`} draggable="false" />
          <button className="hit prev" id="hit-prev" aria-label="Previous slide" tabIndex={-1}></button>
          <button className="hit next" id="hit-next" aria-label="Next slide" tabIndex={-1}></button>
        </div>
        <div className="bar">
          <button className="ctl" id="prev" aria-label="Previous slide">&#8592;</button>
          <span className="count" id="count" aria-live="polite">1 / {PAGES}</span>
          <button className="ctl" id="next" aria-label="Next slide">&#8594;</button>
          <span className="spacer"></span>
          <button className="ctl" id="fs" aria-label="Full screen" title="Full screen (F)">&#x26F6;</button>
        </div>
        <div className="progress"><span id="progress" style={{ width: `${100 / PAGES}%` }}></span></div>
        <p className="hint">Use the arrow keys or click the sides of a slide to move through the deck.</p>
        <div className="scroll">
          {Array.from({ length: PAGES }, (_, i) => {
            const n = i + 1
            // Only shown on phones (CSS). Lazy images inside a hidden
            // container never load, so desktops don't fetch these twice.
            return (
              <figure key={n} id={`s${n}`} data-n={n}>
                <img src={slide(n)} alt={`${TITLE}, slide ${n} of ${PAGES}`} loading={n <= 2 ? 'eager' : 'lazy'} decoding="async" draggable="false" />
                <figcaption>{n} / {PAGES}</figcaption>
              </figure>
            )
          })}
        </div>
      </main>
      <footer>Design preview of the investor slide viewer · financial figures are placeholders</footer>
    </div>
  )
}
