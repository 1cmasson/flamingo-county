import path from 'node:path'
import type { Payload } from 'payload'

import type { HqMedia } from '../payload-types'
import { ACTION_LABELS, type ApprovalKind } from './approvals'
import { emailFingerprint } from './emailApprovals'
import { EMAIL_FROM } from './resend'
import { draftClashes, draftFingerprint, miamiTime } from './hq'
import { publishFingerprint } from './publishRequests'
import { routes } from './routes'
import { spendFingerprint } from './spendApprovals'
import { pollTally, pollWinner, siteVotesFor } from './storyPolls'
import {
  VOTE_OFFER_EVENT,
  audience,
  pollInBoth,
  resultAudienceCount,
  voteOfferFingerprint,
  voteResultFingerprint,
} from './voteWhatsapp'
import { restConfigured } from './whatsapp'

/**
 * Everything waiting for the owner's tap, for the HQ inbox (/admin/hq/inbox).
 *
 * Listed by status, never through Telegram: a draft whose Telegram preview
 * never went out (no `telegramMessageId`) still shows. Each card carries the
 * hash of exactly what it shows; the decision refuses if the item no longer
 * hashes to it (lib/approvals.ts).
 *
 * The owner's own page, so it shows what Telegram shows: the whole email,
 * the exact command, the change list. Times are Miami's.
 */

export type InboxCard = {
  kind: ApprovalKind
  kindLabel: string
  id: number
  hash: string
  title: string
  asked: string
  createdAt: string
  expires: string | null
  expired: boolean
  /** Whether a Telegram message with buttons went out for it too. */
  telegram: boolean
  labels: [string, string]
  warnings: string[]
  social?: {
    caption: string
    platforms: string[]
    when: string
    format: string | null
    trial: string | null
    language: string | null
    media: { url: string; video: boolean }[]
  }
  publish?: { collection: string; reason: string | null; lines: string[]; adminUrl: string }
  spend?: { cost: string | null; command: string }
  email?: {
    from: string
    to: string
    cc: string | null
    subject: string
    body: string
    quote: string | null
    why: string | null
    reply: boolean
    attachments: { name: string; url: string; size: string }[]
  }
  vote?: { question: string; audience: number; es: number; en: number; tests: number; link: string; closes: string }
  voteResult?: { winner: string; counts: { title: string; n: number; pct: number }[]; total: number; audience: number; link: string }
}

const KIND_LABEL: Record<ApprovalKind, string> = {
  social: '📣 Social post',
  publish: '🌐 Publish',
  spend: '💸 Paid step',
  email: '✉️ Email',
  vote: '🗳️ Vote notice',
  'vote-result': '🏆 Vote winner',
}

const LIMIT = 30
const DAY = 86_400_000

const mediaUrl = (m: HqMedia) => m.url ?? (m.filename ? `/api/hq-media/file/${encodeURIComponent(m.filename)}` : null)
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`
const isExpired = (at: string | null | undefined, now: Date) => Boolean(at && new Date(at).getTime() < now.getTime())

function card(
  kind: ApprovalKind,
  base: { id: number; createdAt: string; expiresAt?: string | null; telegramMessageId?: number | null },
  now: Date,
  rest: Pick<InboxCard, 'hash' | 'title'> & Partial<InboxCard>,
): InboxCard {
  return {
    kind,
    kindLabel: KIND_LABEL[kind],
    id: base.id,
    asked: miamiTime(base.createdAt),
    createdAt: base.createdAt,
    expires: base.expiresAt ? miamiTime(base.expiresAt) : null,
    expired: isExpired(base.expiresAt, now),
    telegram: Boolean(base.telegramMessageId),
    labels: ACTION_LABELS[kind],
    warnings: [],
    ...rest,
  }
}

async function socialCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  const { docs } = await payload.find({
    collection: 'hq-social-drafts',
    where: { status: { equals: 'pending' } },
    sort: 'scheduledFor',
    limit: LIMIT,
    depth: 1,
    overrideAccess: true,
  })
  const out: InboxCard[] = []
  for (const d of docs) {
    const media = (d.media ?? [])
      .filter((m): m is HqMedia => typeof m === 'object' && m !== null)
      .map((m) => ({ url: mediaUrl(m), video: (m.mimeType ?? '').startsWith('video/') }))
      .filter((m): m is { url: string; video: boolean } => Boolean(m.url))
    const clashes = await draftClashes(payload, d).catch(() => [])
    const warnings = clashes.map((c) => {
      const first = c.caption.split('\n')[0].trim()
      return `⚠️ Within 3 h of draft #${c.id} (${miamiTime(c.scheduledFor)}): ${first.length > 60 ? `${first.slice(0, 59)}…` : first}`
    })
    if (new Date(d.scheduledFor).getTime() < now.getTime()) warnings.unshift('⏱️ Its time has passed: approving posts it right away.')
    out.push(
      card('social', d, now, {
        // The hash is over the ids, as Approve sees them; depth 1 here only fetches the files.
        hash: draftFingerprint(d),
        title: d.format === 'story' ? `Instagram story #${d.id}` : `Social draft #${d.id}`,
        warnings,
        social: {
          caption: d.caption,
          platforms: (d.platforms ?? []).map((p) => p[0].toUpperCase() + p.slice(1)),
          when: miamiTime(d.scheduledFor),
          format: d.format ?? null,
          trial: d.trialReel ?? null,
          language: d.language ?? null,
          media,
        },
      }),
    )
  }
  return out
}

async function publishCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  const admin = payload.config.routes.admin
  const { docs } = await payload.find({
    collection: 'hq-publish-requests',
    where: { status: { equals: 'pending' } },
    sort: '-createdAt',
    limit: LIMIT,
    depth: 0,
    overrideAccess: true,
  })
  return docs.map((r) => {
    const lines = (r.preview ?? '').split('\n').filter(Boolean)
    const global = r.targetId === 'global'
    return card('publish', r, now, {
      hash: publishFingerprint(r),
      title: r.title ?? `${r.collection} #${r.targetId}`,
      warnings: lines.filter((l) => l.startsWith('⚠️')),
      publish: {
        collection: r.collection,
        reason: r.reason ?? null,
        lines: lines.filter((l) => !l.startsWith('⚠️')).map((l) => l.replace(/^•\s*/, '')),
        adminUrl: `${admin}/${global ? `globals/${r.collection}` : `collections/${r.collection}/${r.targetId}`}`,
      },
    })
  })
}

async function spendCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  const { docs } = await payload.find({
    collection: 'hq-spend-approvals',
    where: { status: { equals: 'pending' } },
    sort: '-createdAt',
    limit: LIMIT,
    depth: 0,
    overrideAccess: true,
  })
  return docs.map((r) =>
    card('spend', r, now, {
      hash: spendFingerprint(r),
      title: r.reason,
      spend: { cost: r.cost ?? null, command: r.command },
    }),
  )
}

async function emailCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  const { docs } = await payload.find({
    collection: 'hq-email-approvals',
    where: { status: { equals: 'pending' } },
    sort: '-createdAt',
    limit: LIMIT,
    depth: 1,
    overrideAccess: true,
  })
  return docs.map((r) => {
    const files = (r.attachments ?? []).filter((a): a is HqMedia => typeof a === 'object' && a !== null)
    return card('email', r, now, {
      hash: emailFingerprint(r),
      title: r.subject,
      email: {
        from: EMAIL_FROM,
        to: r.to,
        cc: r.cc ?? null,
        subject: r.subject,
        body: r.body,
        quote: r.quote ?? null,
        why: r.why ?? null,
        reply: Boolean(r.inReplyTo),
        attachments: files.map((f) => ({
          name: path.basename(f.filename ?? `file-${f.id}`),
          url: mediaUrl(f) ?? '#',
          size: mb(f.filesize ?? 0),
        })),
      },
    })
  })
}

const eventData = (d: unknown): Record<string, unknown> =>
  d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : {}

async function voteCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  const { docs } = await payload.find({
    collection: 'hq-events',
    where: { type: { equals: VOTE_OFFER_EVENT } },
    sort: '-createdAt',
    limit: 10,
    depth: 0,
    overrideAccess: true,
  })
  const out: InboxCard[] = []
  for (const ev of docs) {
    const data = eventData(ev.data)
    if (data.state !== 'offered') continue
    const pollId = Number(ev.refId)
    const p = await pollInBoth(payload, pollId)
    if (!p || !p.poll.closesAt || new Date(p.poll.closesAt).getTime() <= now.getTime()) continue
    const people = await audience(payload, pollId)
    if (!people.length) continue
    const es = people.filter((r) => r.lang !== 'en').length
    out.push(
      card(
        'vote',
        { id: pollId, createdAt: ev.createdAt, telegramMessageId: typeof data.telegramMessageId === 'number' ? data.telegramMessageId : null },
        now,
        {
          hash: voteOfferFingerprint(p),
          title: `Vote open: ${p.es.title}`,
          // Offers are only ever made in Telegram, so there is always a message there.
          telegram: true,
          vote: {
            question: p.es.question ?? p.es.title,
            audience: people.length,
            es,
            en: people.length - es,
            tests: people.filter((r) => r.test).length,
            link: routes.storyPoll('es', p.poll.slug),
            closes: miamiTime(p.poll.closesAt),
          },
        },
      ),
    )
  }
  return out
}

async function voteResultCards(payload: Payload, now: Date): Promise<InboxCard[]> {
  // Only where the send would work, like Telegram's button.
  if (!restConfigured()) return []
  const { docs } = await payload.find({
    collection: 'hq-events',
    where: { and: [{ type: { equals: 'poll.closed' } }, { createdAt: { greater_than: new Date(now.getTime() - 7 * DAY).toISOString() } }] },
    sort: '-createdAt',
    limit: 10,
    depth: 0,
    overrideAccess: true,
  })
  const out: InboxCard[] = []
  for (const ev of docs) {
    const data = eventData(ev.data)
    if (!data.winner || data.resultState === 'skipped') continue
    const pollId = Number(ev.refId)
    const n = await resultAudienceCount(payload, pollId)
    if (!n) continue
    const p = await pollInBoth(payload, pollId)
    if (!p) continue
    const { counts, total } = pollTally(p.en, await siteVotesFor(payload, pollId))
    const win = pollWinner(p.en, { counts, total })
    if (!win) continue
    const pct = (k: number) => (total ? Math.round((100 * k) / total) : 0)
    out.push(
      card(
        'vote-result',
        { id: pollId, createdAt: ev.createdAt, telegramMessageId: typeof data.telegramMessageId === 'number' ? data.telegramMessageId : null },
        now,
        {
          hash: voteResultFingerprint(p, win.key),
          title: `Vote closed: ${p.en.title}`,
          voteResult: {
            winner: win.title,
            counts: (p.en.options ?? []).map((o) => ({ title: o.title, n: counts[o.key] ?? 0, pct: pct(counts[o.key] ?? 0) })),
            total,
            audience: n,
            link: routes.storyPoll('en', p.poll.slug),
          },
        },
      ),
    )
  }
  return out
}

/**
 * Every waiting item, newest first. A request past its expiry (a paid step
 * after 6 hours, an email after 24, a publish request after 72) is left out:
 * its status only turns `expired` when someone taps it, and a tap could only
 * say so. Claude has to ask again.
 */
export async function loadApprovals(payload: Payload, now: Date = new Date()): Promise<InboxCard[]> {
  const groups = await Promise.all([
    socialCards(payload, now),
    publishCards(payload, now),
    spendCards(payload, now),
    emailCards(payload, now),
    voteCards(payload, now),
    voteResultCards(payload, now),
  ])
  return groups
    .flat()
    .filter((c) => !c.expired)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
}
