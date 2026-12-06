// Slide viewer for /d/<code> pages (served as a static asset; the page's
// CSP only allows scripts from this origin). Reads its settings from
// <main id="viewer" data-base data-pages data-v>.
;(() => {
  const root = document.getElementById('viewer')
  if (!root) return
  const base = root.dataset.base
  const pages = Number(root.dataset.pages) || 1
  const v = root.dataset.v
  const $ = (id) => document.getElementById(id)
  const img = $('slide')
  const stage = $('stage')
  const title = document.querySelector('h1').textContent
  const src = (n) => `${base}${n}.jpg?v=${v}`

  const cache = new Map()
  function preload(n) {
    if (n < 1 || n > pages || cache.has(n)) return
    const i = new Image()
    i.src = src(n)
    cache.set(n, i)
  }

  // Tells public/track.js (analytics) which slide is showing and how the
  // reader got there. Only fires when the slide actually changes.
  let reported = 0
  function report(n, how) {
    if (n === reported) return
    reported = n
    document.dispatchEvent(new CustomEvent('k8:slide', { detail: { n, how } }))
  }

  let current = 1
  function show(n, how = 'click') {
    n = Math.min(pages, Math.max(1, n))
    current = n
    report(n, how)
    img.src = src(n)
    img.alt = `${title}, slide ${n} of ${pages}`
    $('count').textContent = `${n} / ${pages}`
    $('progress').style.width = `${(n / pages) * 100}%`
    $('prev').disabled = n === 1
    $('next').disabled = n === pages
    const hash = `#${n}`
    // replaceState: Back leaves the deck instead of stepping through slides.
    if (location.hash !== hash) history.replaceState(null, '', hash)
    preload(n + 1)
    preload(n - 1)
    preload(n + 2)
  }
  const go = (d, how) => show(current + d, how)

  $('prev').addEventListener('click', () => go(-1))
  $('next').addEventListener('click', () => go(1))
  $('hit-prev').addEventListener('click', () => go(-1))
  $('hit-next').addEventListener('click', () => go(1))

  function fullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      ;(document.exitFullscreen || document.webkitExitFullscreen).call(document)
    } else {
      const req = stage.requestFullscreen || stage.webkitRequestFullscreen
      if (req) req.call(stage)
      document.dispatchEvent(new CustomEvent('k8:fullscreen', { detail: { n: current } }))
    }
  }
  $('fs').addEventListener('click', fullscreen)
  if (!(stage.requestFullscreen || stage.webkitRequestFullscreen)) $('fs').hidden = true

  // Same breakpoint as the page CSS: phones get the stacked scroll view.
  const phone = window.matchMedia('(max-width: 760px)')

  document.addEventListener('keydown', (e) => {
    if (phone.matches || e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.key
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') go(1, 'key')
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') go(-1, 'key')
    else if (k === 'Home') show(1, 'key')
    else if (k === 'End') show(pages, 'key')
    else if (k === 'f' || k === 'F') fullscreen()
    else return
    e.preventDefault()
  })

  // Swipe on touch screens.
  let x0 = null
  let y0 = null
  stage.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX
    y0 = e.touches[0].clientY
  }, { passive: true })
  stage.addEventListener('touchend', (e) => {
    if (x0 === null) return
    const dx = e.changedTouches[0].clientX - x0
    const dy = e.changedTouches[0].clientY - y0
    x0 = null
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1, 'swipe')
  })

  // A light deterrent only: anyone can still screenshot a slide.
  stage.addEventListener('contextmenu', (e) => e.preventDefault())

  // Scroll view: track the slide in view (for the URL and for switching
  // views on rotation), and land on #n when opening a link to a slide.
  const figures = [...document.querySelectorAll('#scroll figure')]
  // After the layout switch has been laid out, or the jump lands short.
  const scrollTo = (n) => requestAnimationFrame(() => requestAnimationFrame(() => figures[n - 1]?.scrollIntoView({ block: 'start' })))
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      if (!phone.matches) return
      for (const e of entries) {
        if (!e.isIntersecting) continue
        current = Number(e.target.dataset.n)
        report(current, 'scroll')
        history.replaceState(null, '', `#${current}`)
      }
    }, { threshold: 0.6 })
    figures.forEach((f) => seen.observe(f))
  }
  phone.addEventListener('change', () => (phone.matches ? scrollTo(current) : show(current)))

  const fromHash = () => Number(location.hash.slice(1)) || 1
  window.addEventListener('hashchange', () => (phone.matches ? scrollTo(fromHash()) : show(fromHash(), 'hash')))
  show(fromHash(), 'open')
  if (phone.matches && fromHash() > 1) scrollTo(fromHash())
})()
