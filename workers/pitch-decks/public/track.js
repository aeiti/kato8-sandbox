// Deck analytics for /d/<code> pages. Sends small batches of events to this
// Worker (POST /e/<code>), which checks them and forwards them to GA4 (see
// src/analytics.js). Nothing here talks to Google, sets cookies, or sends
// the link code anywhere but this origin.
//
// Slide decks: public/viewer.js announces slide changes ('k8:slide') and
// full screen ('k8:fullscreen'). Website decks: sections are found as
// `main > section[data-n]` (id + data-label), the structure the web decks
// share; the current one is the last whose top has passed a third of the
// way down the screen, the same rule their own section nav uses.
//
// Time only counts while the tab is visible.
;(() => {
  const m = location.pathname.match(/^\/d\/([^/]+)/)
  if (!m) return
  const endpoint = `/e/${m[1]}`

  // Client id: random, kept in this site's localStorage (not a cookie), so
  // repeat visits from the same browser count as one reader.
  const rand = () => Math.floor(Math.random() * 2147483647)
  let cid
  try {
    cid = localStorage.getItem('k8d.cid')
    if (!/^[0-9]+\.[0-9]+$/.test(cid || '')) {
      cid = `${rand()}.${Math.floor(Date.now() / 1000)}`
      localStorage.setItem('k8d.cid', cid)
    }
  } catch {
    cid = `${rand()}.${Math.floor(Date.now() / 1000)}`
  }
  const sid = String(Math.floor(Date.now() / 1000))

  // Visible time.
  let visibleMs = 0
  let visibleSince = document.visibilityState === 'visible' ? performance.now() : null
  const visibleNow = () => visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince)
  let engagedSent = 0 // visible ms already reported as engagement_time_msec

  let queue = []
  let timer = 0
  function track(name, params = {}) {
    const now = visibleNow()
    queue.push({ name, params: { ...params, engagement_time_msec: Math.round(Math.max(1, now - engagedSent)) } })
    engagedSent = now
    if (queue.length >= 15) flush()
    else if (!timer) timer = setTimeout(flush, 2000)
  }
  function flush(beacon = false) {
    clearTimeout(timer)
    timer = 0
    if (!queue.length) return
    const body = JSON.stringify({ cid, sid, events: queue })
    queue = []
    if (beacon && navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }))) return
    fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'omit' }).catch(() => {})
  }
  const secs = (ms) => Math.round(ms / 100) / 10

  // Current slide or section, and the time spent on it.
  let current = null // { key, number, kind }
  let currentSince = 0
  let furthest = 0
  let total = 0
  let completed = false
  function leaveCurrent() {
    if (!current) return
    const s = secs(visibleNow() - currentSince)
    if (s >= 0.5) {
      if (current.kind === 'slide') track('slide_time', { slide_number: current.number, seconds: s })
      else track('section_time', { section_id: current.key, seconds: s })
    }
  }
  function enter(next) {
    leaveCurrent()
    current = next
    currentSince = visibleNow()
    furthest = Math.max(furthest, next.number)
    if (!completed && total && next.number >= total) {
      completed = true
      track('deck_complete', { seconds_total: secs(visibleNow()) })
    }
  }

  track('deck_open')

  // Slide decks.
  const viewer = document.getElementById('viewer')
  if (viewer) {
    total = Number(viewer.dataset.pages) || 0
    document.addEventListener('k8:slide', (e) => {
      const { n, how } = e.detail
      track('slide_view', { slide_number: n, nav_method: how })
      enter({ kind: 'slide', key: String(n), number: n })
    })
    document.addEventListener('k8:fullscreen', (e) => track('fullscreen_on', { slide_number: e.detail.n }))
  }

  // Website decks.
  const sections = viewer ? [] : [...document.querySelectorAll('main > section[data-n]')]
  if (sections.length) {
    total = sections.length
    const depthMarks = [25, 50, 75, 100]
    let frame = 0
    const check = () => {
      frame = 0
      const line = window.innerHeight / 3
      let i = 0
      sections.forEach((s, k) => {
        if (s.getBoundingClientRect().top <= line) i = k
      })
      const s = sections[i]
      const key = s.id || `section-${i + 1}`
      if (!current || current.key !== key) {
        track('section_view', { section_id: key, section_label: s.dataset.label || key, section_number: i + 1 })
        enter({ kind: 'section', key, number: i + 1 })
      }
      const max = document.documentElement.scrollHeight - window.innerHeight
      const pct = max > 0 ? (window.scrollY / max) * 100 : 100
      while (depthMarks.length && pct >= depthMarks[0] - 0.5) track('scroll_depth', { percent: depthMarks.shift() })
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    check()
  }

  // Links out of the deck (trailer, store page, email).
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]')
    if (!a) return
    let url
    try {
      url = new URL(a.href, location.href)
    } catch {
      return
    }
    if (url.origin === location.origin) return
    const host = url.protocol === 'mailto:' ? 'mailto' : url.protocol === 'tel:' ? 'tel' : url.hostname
    const label = (a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)
    track('outbound_click', { url_host: host, label: label || host })
  }, true)

  // Leaving (tab hidden, closed, or navigated away): close out the current
  // slide/section and send what's left. Sent each time the tab is hidden,
  // so a reader who comes back later is still counted.
  function hidden() {
    if (visibleSince === null) return
    leaveCurrent()
    visibleMs += performance.now() - visibleSince
    visibleSince = null
    track('deck_leave', { seconds_visible: secs(visibleMs), ...(furthest ? { furthest } : {}) })
    flush(true)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hidden()
    else if (visibleSince === null) {
      visibleSince = performance.now()
      if (current) currentSince = visibleNow()
      engagedSent = visibleNow()
    }
  })
  addEventListener('pagehide', hidden)
})()
