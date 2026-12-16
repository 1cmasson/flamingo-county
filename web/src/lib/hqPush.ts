import type { Payload } from 'payload'
import webpush from 'web-push'

/**
 * Phone alerts for the approvals inbox (/admin/hq/inbox), next to Telegram,
 * never instead of it.
 *
 * Standard Web Push with VAPID keys from the environment:
 *
 *   VAPID_PUBLIC_KEY   the public key (also handed to the browser to subscribe)
 *   VAPID_PRIVATE_KEY  the private key; never leaves the server
 *   VAPID_SUBJECT      a mailto: or https: contact for the push services
 *
 * With any of them unset, nothing is sent and nothing fails: the inbox works
 * without alerts. Generate a pair once with `npx web-push generate-vapid-keys`.
 *
 * What a push says is short on purpose: the kind of item and its number, e.g.
 * "✉️ Email #12 waiting". No email bodies, phone numbers or captions: the
 * detail is on the inbox page, behind the owner's login.
 *
 * Never throws and is never awaited on a caller's path (`pushOwner` returns
 * at once): a dead push service must not slow or fail a draft save, a publish
 * request or a cron job.
 */

export type PushMessage = {
  title: string
  body?: string
  /** Where tapping the alert goes. Defaults to the inbox. */
  url?: string
  /** One alert per item: a newer one with the same tag replaces it. */
  tag?: string
}

export const INBOX_PATH = '/admin/hq/inbox'

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null
}

export function pushConfigured(): boolean {
  return Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY?.trim() && process.env.VAPID_SUBJECT?.trim())
}

type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } }
type Sender = (sub: Subscription, body: string) => Promise<{ statusCode: number }>

const webPushSender: Sender = (sub, body) =>
  webpush.sendNotification(sub, body, {
    TTL: 24 * 3600,
    urgency: 'high',
    vapidDetails: {
      subject: process.env.VAPID_SUBJECT!.trim(),
      publicKey: vapidPublicKey()!,
      privateKey: process.env.VAPID_PRIVATE_KEY!.trim(),
    },
  })

let sender: Sender = webPushSender

/** For tests: swap the network send for a fake. Pass nothing to restore it. */
export function setPushSender(fake?: Sender): void {
  sender = fake ?? webPushSender
}

/** A device name the owner can recognise in the admin, from the user agent. */
export function deviceName(ua: string | null | undefined): string {
  const s = ua ?? ''
  const os = /iPhone/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'Android' : /Mac OS X/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : 'Device'
  const browser = /Edg\//.test(s) ? 'Edge' : /CriOS|Chrome\//.test(s) ? 'Chrome' : /FxiOS|Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : 'browser'
  return `${os} · ${browser}`
}

/**
 * Send one alert to every saved device. Resolves to how many took it. A
 * subscription the push service says is gone (404/410) is deleted.
 */
export async function sendPush(payload: Payload, msg: PushMessage): Promise<number> {
  if (!pushConfigured()) return 0
  const { docs } = await payload.find({
    collection: 'hq-push-subscriptions',
    limit: 50,
    depth: 0,
    overrideAccess: true,
  })
  const body = JSON.stringify({ title: msg.title, body: msg.body ?? '', url: msg.url ?? INBOX_PATH, tag: msg.tag })
  let delivered = 0
  for (const row of docs) {
    try {
      await sender({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, body)
      delivered++
      await payload.update({
        collection: 'hq-push-subscriptions',
        id: row.id,
        data: { lastSentAt: new Date().toISOString(), failures: 0 },
        overrideAccess: true,
      })
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        await payload.delete({ collection: 'hq-push-subscriptions', id: row.id, overrideAccess: true }).catch(() => undefined)
      } else {
        console.error('[hq push] send failed:', status ?? (err instanceof Error ? err.message : err))
        await payload
          .update({ collection: 'hq-push-subscriptions', id: row.id, data: { failures: (row.failures ?? 0) + 1 }, overrideAccess: true })
          .catch(() => undefined)
      }
    }
  }
  return delivered
}

const pending = new Set<Promise<unknown>>()

/**
 * Fire-and-forget `sendPush` for the places that create approval items. Never
 * throws, never blocks the caller.
 */
export function pushOwner(payload: Payload, msg: PushMessage): void {
  if (!pushConfigured()) return
  const p = sendPush(payload, msg)
    .catch((err) => console.error('[hq push] failed:', err instanceof Error ? err.message : err))
    .finally(() => pending.delete(p))
  pending.add(p)
}

/** Waits for the alerts already started. For tests. */
export async function settlePushes(): Promise<void> {
  await Promise.all([...pending])
}
