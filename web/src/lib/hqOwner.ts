import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'

/**
 * Who may decide from the HQ inbox: the owner, in his own logged-in browser.
 *
 * "Publishing needs the owner's tap" is a hard rule, so the inbox's write
 * endpoints (approve/reject, alert subscriptions) refuse everything else:
 *
 *   - **No header auth at all.** A request carrying an `Authorization` header
 *     (an MCP API key, `users API-Key`, a `JWT`/`Bearer` token) is refused
 *     before anything is read, and the session is looked up from the cookie
 *     alone. Claude's MCP key can never approve, and there is no MCP tool
 *     for it either (lib/mcpTools.ts has none, on purpose).
 *   - **A `users` session from the cookie** (Payload's `local-jwt` strategy).
 *   - **The owner's account.** `HQ_OWNER_EMAIL` names it. Unset, nobody can
 *     decide from the inbox (Telegram is unaffected).
 *   - **CSRF.** The `Origin` must be this site, a browser's `Sec-Fetch-Site`
 *     must say same-origin, and the `x-hq-csrf` header must carry the token
 *     the server rendered into the page (an HMAC of the user, keyed with
 *     PAYLOAD_SECRET). Payload's cookie is also SameSite=Lax.
 */

export type OwnerUser = { id: number | string; email: string }

export type OwnerCheck =
  | { ok: true; user: OwnerUser }
  | { ok: false; status: 400 | 401 | 403; error: string }

export function ownerEmail(): string | null {
  const e = process.env.HQ_OWNER_EMAIL?.trim().toLowerCase()
  return e || null
}

/** Whether this logged-in admin user is the owner named by `HQ_OWNER_EMAIL`. */
export function isOwnerUser(user: unknown): user is OwnerUser {
  const owner = ownerEmail()
  if (!owner || !user || typeof user !== 'object') return false
  const u = user as { email?: unknown; collection?: unknown }
  return u.collection === 'users' && typeof u.email === 'string' && u.email.trim().toLowerCase() === owner
}

/** The page's anti-CSRF token for this user. Not a secret from the user, only from other sites. */
export function csrfToken(user: OwnerUser): string {
  return createHmac('sha256', process.env.PAYLOAD_SECRET || 'unset')
    .update(`hq-inbox:${user.id}:${user.email.toLowerCase()}`)
    .digest('base64url')
}

function sameToken(given: string | null, expected: string): boolean {
  const a = Buffer.from(given ?? '')
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const originOf = (url: string | undefined | null): string | null => {
  if (!url) return null
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

/**
 * The origins this site answers on: the configured public URL, the request's
 * own URL, and the host it came in on through Railway's and Cloudflare's
 * forwarding headers (`req.url` may carry the internal one). A browser on
 * another site sends its own origin, which is none of these.
 */
export function siteOrigins(req: Request): Set<string> {
  const out = new Set<string>()
  for (const u of [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_SERVER_URL, req.url]) {
    const o = originOf(u)
    if (o) out.add(o)
  }
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim()
  if (host) {
    const proto = (req.headers.get('x-forwarded-proto') ?? new URL(req.url).protocol.replace(':', '')).split(',')[0].trim()
    out.add(`${proto}://${host}`)
  }
  return out
}

/** Every check above, in order. The route answers `status` with `error` on refusal. */
export async function checkOwnerRequest(payload: Payload, req: Request): Promise<OwnerCheck> {
  if (req.headers.has('authorization')) {
    return { ok: false, status: 403, error: 'API keys and tokens are not accepted here. Decide from the HQ page.' }
  }
  const cookie = req.headers.get('cookie')
  if (!cookie) return { ok: false, status: 401, error: 'Log in to the admin first.' }

  // The cookie and nothing else: no header the caller sent can pick another strategy.
  const { user } = await payload.auth({ headers: new Headers({ cookie }) }).catch(() => ({ user: null }))
  if (!user) return { ok: false, status: 401, error: 'Log in to the admin first.' }
  const strategy = (user as { _strategy?: string })._strategy
  if (user.collection !== 'users' || strategy !== 'local-jwt') {
    return { ok: false, status: 403, error: 'Only the owner’s own login can decide.' }
  }
  if (!ownerEmail()) return { ok: false, status: 403, error: 'HQ_OWNER_EMAIL is not set on the server, so nobody can decide here yet.' }
  if (!isOwnerUser(user)) return { ok: false, status: 403, error: 'Only the owner can decide.' }

  const origin = req.headers.get('origin')
  if (!origin || !siteOrigins(req).has(origin)) return { ok: false, status: 403, error: 'Wrong origin.' }
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return { ok: false, status: 403, error: 'Wrong origin.' }
  if (!sameToken(req.headers.get('x-hq-csrf'), csrfToken(user))) {
    return { ok: false, status: 403, error: 'Reload the page and try again.' }
  }
  return { ok: true, user }
}
