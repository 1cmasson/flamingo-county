import { getPayload } from 'payload'
import config from '../../../../../payload.config'
import { decide, isApprovalKind, plainText } from '../../../../../lib/approvals'
import { checkOwnerRequest } from '../../../../../lib/hqOwner'

/**
 * The HQ inbox's Approve / Reject (/admin/hq/inbox).
 *
 *   POST { kind, id, action: 'approve' | 'reject', hash }
 *
 * Only the owner's logged-in browser gets through (lib/hqOwner.ts: no
 * Authorization header of any kind, the `users` cookie session, the owner's
 * email, same origin and the page's CSRF token). Then the same `decide` the
 * Telegram buttons use (lib/approvals.ts), bound to the hash the card showed.
 */

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: Request) {
  const payload = await getPayload({ config })
  const who = await checkOwnerRequest(payload, req)
  if (!who.ok) return json(who.status, { error: who.error })

  let body: { kind?: unknown; id?: unknown; action?: unknown; hash?: unknown }
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'Send JSON.' })
  }
  const id = Number(body.id)
  if (!isApprovalKind(body.kind) || !Number.isInteger(id) || id <= 0) return json(400, { error: 'Unknown item.' })
  if (body.action !== 'approve' && body.action !== 'reject') return json(400, { error: 'Approve or reject.' })
  if (typeof body.hash !== 'string' || !/^[0-9a-f]{64}$/.test(body.hash)) {
    return json(400, { error: 'Missing the content hash: reload the inbox.' })
  }

  try {
    const out = await decide(payload, { kind: body.kind, id, action: body.action, channel: 'hq', hash: body.hash })
    console.log(`[hq inbox] ${body.kind} #${id} ${body.action} by ${who.user.email}: ${out.decided ? 'decided' : 'no change'}`)
    return json(200, { decided: out.decided, text: plainText(out.text) })
  } catch (err) {
    console.error('[hq inbox] decide failed:', err)
    return json(500, { error: 'Something went wrong. Nothing was changed if this item still shows as waiting.' })
  }
}
