import { getPayload } from 'payload'
import config from '../../../../payload.config'
import { deviceName, pushConfigured, sendPush } from '../../../../lib/hqPush'
import { checkOwnerRequest } from '../../../../lib/hqOwner'

/**
 * Alerts on this device, from the HQ inbox's button.
 *
 *   POST   { subscription }        save this browser's push subscription
 *   POST   { test: true }          send a test alert to every saved device
 *   DELETE { endpoint }           forget one
 *
 * Owner only, like the decide route (lib/hqOwner.ts): a row here decides
 * where approval alerts go.
 */

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

type Sub = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }

const validEndpoint = (e: unknown): e is string => {
  if (typeof e !== 'string' || e.length > 1000) return false
  try {
    return new URL(e).protocol === 'https:'
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  const payload = await getPayload({ config })
  const who = await checkOwnerRequest(payload, req)
  if (!who.ok) return json(who.status, { error: who.error })
  if (!pushConfigured()) return json(503, { error: 'Alerts are not set up on the server yet (VAPID keys).' })

  const body = (await req.json().catch(() => null)) as { subscription?: Sub; test?: unknown } | null
  if (body?.test === true) {
    const n = await sendPush(payload, { title: '🦩 Flamingo HQ', body: 'Alerts work on this device.', tag: 'hq-test' })
    return json(200, { delivered: n })
  }

  const sub = body?.subscription
  const p256dh = sub?.keys?.p256dh
  const auth = sub?.keys?.auth
  if (!sub || !validEndpoint(sub.endpoint) || typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 100) {
    return json(400, { error: 'Not a push subscription.' })
  }
  const data = {
    endpoint: sub.endpoint,
    p256dh,
    auth,
    user: Number(who.user.id),
    device: deviceName(req.headers.get('user-agent')),
    failures: 0,
  }
  const { docs } = await payload.find({
    collection: 'hq-push-subscriptions',
    where: { endpoint: { equals: sub.endpoint } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (docs[0]) await payload.update({ collection: 'hq-push-subscriptions', id: docs[0].id, data, overrideAccess: true })
  else await payload.create({ collection: 'hq-push-subscriptions', data, overrideAccess: true })
  return json(200, { ok: true })
}

export async function DELETE(req: Request) {
  const payload = await getPayload({ config })
  const who = await checkOwnerRequest(payload, req)
  if (!who.ok) return json(who.status, { error: who.error })
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null
  if (!validEndpoint(body?.endpoint)) return json(400, { error: 'Not a push subscription.' })
  await payload.delete({
    collection: 'hq-push-subscriptions',
    where: { endpoint: { equals: body.endpoint } },
    overrideAccess: true,
  })
  return json(200, { ok: true })
}
