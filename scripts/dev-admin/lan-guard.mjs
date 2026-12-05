/**
 * Dev-only guard for the admin panels when the dev server is reachable
 * from the network (`npm run dev:lan`).
 *
 * The panels (/__admin, /__bios, /__decks) have no login, and their APIs
 * rewrite project files and `git push`. So only this machine and the
 * addresses in DEV_ADMIN_ALLOW may reach them; everyone else on the
 * network can still view the sandbox pages but gets a 403 here.
 *
 * DEV_ADMIN_ALLOW is a comma-separated list of IP addresses, read from
 * the environment or from .env.local (gitignored). Not VITE_-prefixed,
 * so it is never inlined into the client bundle.
 *
 * A blocked request's 403 page and the server log both show the caller's
 * address, which is the easiest way to find a phone's IP to allow.
 *
 * Must be listed before the admin plugins in vite.config.js so its
 * middleware runs first.
 */

const GUARDED = ['/__admin', '/__bios', '/__decks']
const LOOPBACK = new Set(['127.0.0.1', '::1'])

/** `::ffff:192.168.1.5` → `192.168.1.5` */
function normalize(addr) {
  return String(addr || '').replace(/^::ffff:/, '')
}

export function parseAllowList(value) {
  return new Set(
    String(value || '')
      .split(',')
      .map((s) => normalize(s.trim()))
      .filter(Boolean),
  )
}

export function isAllowed(remoteAddress, allow) {
  const ip = normalize(remoteAddress)
  return LOOPBACK.has(ip) || allow.has(ip)
}

function isGuarded(url) {
  const p = (url || '/').split('?')[0]
  return GUARDED.some((g) => p === g || p.startsWith(g + '/'))
}

export function devAdminLanGuard(allowValue) {
  const allow = parseAllowList(allowValue)
  return {
    name: 'kato8-dev-admin-lan-guard',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!isGuarded(req.url) || isAllowed(req.socket.remoteAddress, allow)) return next()
        const ip = normalize(req.socket.remoteAddress)
        server.config.logger.warn(`[admin guard] blocked ${ip} → ${req.url.split('?')[0]}`)
        res.statusCode = 403
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(
          `Admin panels are limited to this Mac and allowed devices.\n\n` +
            `Your address: ${ip}\n\n` +
            `To allow it, add DEV_ADMIN_ALLOW=${ip} to .env.local and restart the dev server.\n`,
        )
      })
    },
  }
}
