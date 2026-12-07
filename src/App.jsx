import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
// Sandbox nav is a vendored copy of the main-site Nav with an added
// "Investors" tab (not yet upstream — PROCESS.md §1b). Swap back to the
// imported `kato8studios-site/src/components/Nav` when the tab graduates.
import Nav from './components/SandboxNav'
import Footer from 'kato8studios-site/src/components/Footer'
// Resets scroll to the top on route change. Without it, a client-side
// navigation keeps the previous page's scroll offset, so clicking a link
// far down the home list opened the next page partway down.
import ScrollToTop from 'kato8studios-site/src/components/ScrollToTop'
import SandboxFrame, { isInFrame, useReportFrameRoute } from './components/SandboxFrame'
import Seo from './components/Seo'
import { getRouteMeta, NOT_FOUND_META } from './data/seo-config'
import HomePage from './pages/HomePage'
import KickstarterButtonsPage from './pages/KickstarterButtonsPage'
import KickstarterButtonV2Page from './pages/KickstarterButtonV2Page'
import CrowdfundingGamesPage from './pages/CrowdfundingGamesPage'
import CrowdfundingGamePage from './pages/CrowdfundingGamePage'
import OurStoryTimelinePage from './pages/OurStoryTimelinePage'
import NewsletterOnAboutPage from './pages/NewsletterOnAboutPage'
import InvestorsPage from './pages/InvestorsPage'
import StudioBiosCodedPage from './pages/StudioBiosCodedPage'
import StudioBiosDesignedPage from './pages/StudioBiosDesignedPage'
import ArchivePage from './pages/ArchivePage'
import ArchiveInvestorsV1Page from './pages/ArchiveInvestorsV1Page'
import ArchiveHomeUsbBackgroundPage from './pages/ArchiveHomeUsbBackgroundPage'
import PreviewPage from './previews/PreviewPage'
// Pages scaffolded from the dev admin panel (scripts/dev-admin) auto-insert
// their `import` line directly below the next marker. Keep the marker line
// intact and on its own — the panel splices new imports right after it.
// ADMIN:PAGE-IMPORTS
import LastLightSlidesPage from './pages/LastLightSlidesPage'
import UsbSlidesPage from './pages/UsbSlidesPage'
import BigBossCleanupSlidesPage from './pages/BigBossCleanupSlidesPage'
import Kato8StudiosSlidesPage from './pages/Kato8StudiosSlidesPage'
import LastLightDeckPage from './pages/LastLightDeckPage'
import UsbDeckPage from './pages/UsbDeckPage'
import BigBossCleanupDeckPage from './pages/BigBossCleanupDeckPage'
import Kato8StudiosDeckPage from './pages/Kato8StudiosDeckPage'
import WebsiteRebuildHomePage from './pages/website-rebuild/HomePage'
import WebsiteRebuildGamePage from './pages/website-rebuild/GamePage'
import WebsiteRebuildAboutPage from './pages/website-rebuild/AboutPage'

export default function App() {
  const location = useLocation()
  useReportFrameRoute()
  const isHome = location.pathname === '/'
  // Full-bleed layout for the crowdfunding demo detail pages, matching the
  // main site's `body-2` treatment for `/games/:slug`. Everything else uses
  // the normal `body` layout.
  const isFullWidthPage = /^\/crowdfunding-games\/[^/]+/.test(location.pathname)
  const bodyClass = isFullWidthPage ? 'body-2' : 'body'
  // Pages that bring their own top bar and footer render without the
  // main-site Nav and Footer (the Last Light web deck is a standalone page).
  const STANDALONE_ROUTES = ['/last-light-deck', '/last-light-slides', '/usb-slides', '/big-boss-cleanup-slides', '/kato8-studios-slides', '/usb-deck', '/big-boss-cleanup-deck', '/kato8-studios-deck', '/website-rebuild']
  // Multi-page standalone experiments: every route under these prefixes.
  const STANDALONE_PREFIXES = ['/website-rebuild/']
  const isStandalone = STANDALONE_ROUTES.includes(location.pathname.replace(/(.)\/$/, '$1')) || STANDALONE_PREFIXES.some((p) => location.pathname.startsWith(p))

  // One <Seo> for the whole app, looked up from seo-config.js by route, so
  // pages don't each carry their own. It renders in every mode: in the
  // sandbox frame's outer document (which owns the address bar, so crawlers
  // that run JS see the page's meta there) and inside the framed page.
  // GitHub Pages serves routes with a trailing slash; the config keys don't.
  const seoPath = location.pathname.replace(/(.)\/$/, '$1')
  const seo = <Seo path={seoPath} {...(getRouteMeta(seoPath) || NOT_FOUND_META)} />

  // The route table, shared by the normal and bare renders so a page added
  // from the admin panel shows up in both. New page routes auto-insert below
  // the ADMIN:PAGE-ROUTES marker (see scripts/dev-admin).
  const routes = (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/kickstarter-buttons" element={<KickstarterButtonsPage />} />
      <Route path="/kickstarter-button-v2" element={<KickstarterButtonV2Page />} />
      <Route path="/crowdfunding-games" element={<CrowdfundingGamesPage />} />
      <Route path="/crowdfunding-games/:slug" element={<CrowdfundingGamePage />} />
      <Route path="/our-story-timeline" element={<OurStoryTimelinePage />} />
      <Route path="/newsletter-on-about" element={<NewsletterOnAboutPage />} />
      <Route path="/investors" element={<InvestorsPage />} />
      <Route path="/studio-bios-coded" element={<StudioBiosCodedPage />} />
      <Route path="/studio-bios-designed" element={<StudioBiosDesignedPage />} />
      <Route path="/archive" element={<ArchivePage />} />
      <Route path="/archive/investors-v1" element={<ArchiveInvestorsV1Page />} />
      <Route path="/archive/home-usb-background" element={<ArchiveHomeUsbBackgroundPage />} />
      {/* Old address from before the archive existed. */}
      <Route path="/home-usb-background" element={<Navigate to="/archive/home-usb-background" replace />} />
      {/* Old Studio Bios addresses, before the coded/designed split was named. */}
      <Route path="/studio-bios" element={<Navigate to="/studio-bios-coded" replace />} />
      <Route path="/studio-bios-frames" element={<Navigate to="/studio-bios-designed" replace />} />
      {/* ADMIN:PAGE-ROUTES — admin-scaffolded page routes insert below this line */}
      <Route path="/last-light-slides" element={<LastLightSlidesPage />} />
      <Route path="/usb-slides" element={<UsbSlidesPage />} />
      <Route path="/big-boss-cleanup-slides" element={<BigBossCleanupSlidesPage />} />
      <Route path="/kato8-studios-slides" element={<Kato8StudiosSlidesPage />} />
      <Route path="/last-light-deck" element={<LastLightDeckPage />} />
      <Route path="/usb-deck" element={<UsbDeckPage />} />
      <Route path="/big-boss-cleanup-deck" element={<BigBossCleanupDeckPage />} />
      <Route path="/kato8-studios-deck" element={<Kato8StudiosDeckPage />} />
      <Route path="/website-rebuild" element={<WebsiteRebuildHomePage />} />
      <Route path="/website-rebuild/games/:slug" element={<WebsiteRebuildGamePage />} />
      <Route path="/website-rebuild/about-us" element={<WebsiteRebuildAboutPage />} />
      <Route path="/components" element={<PreviewPage />} />
      <Route path="/components/:name" element={<PreviewPage />} />
    </Routes>
  )

  // `?bare=1` (used by the dev admin panel's live-preview iframe) renders the
  // routed page alone — no sandbox frame, Nav, or Footer — so a single component or
  // page fills the pane. PreviewPage also drops its own preview bar in this mode.
  const isBare = new URLSearchParams(location.search).get('bare') === '1'
  if (isBare) {
    return (
      <div className={`${bodyClass} body--bare`}>
        {seo}
        <ScrollToTop />
        {routes}
      </div>
    )
  }

  // Every page but the home index is shown inside the sandbox frame: a dark
  // toolbar with the back link, over the page loaded in an iframe (see
  // SandboxFrame). The iframe — or `?frame=0`, for viewing a page full-window —
  // renders the page as prod does: main-site Nav, the route, main-site Footer.
  const isUnframed = new URLSearchParams(location.search).get('frame') === '0'
  if (isInFrame || isUnframed) {
    return (
      <div className={bodyClass}>
        {seo}
        <ScrollToTop />
        {!isStandalone && <Nav />}
        {routes}
        {!isStandalone && <Footer />}
      </div>
    )
  }

  // The home index isn't a Kato.8 page, so it gets the sandbox toolbar alone,
  // without the main-site Nav and Footer.
  if (isHome) {
    return (
      <div className="body">
        {seo}
        <header className="sandbox-toolbar sandbox-toolbar--home">
          <span className="sandbox-toolbar_dots" aria-hidden="true">
            <span /><span /><span />
          </span>
          <span className="sandbox-toolbar_title">Kato.8 Sandbox</span>
        </header>
        {routes}
      </div>
    )
  }

  return (
    <>
      {seo}
      <SandboxFrame />
    </>
  )
}
