import type { Payload } from 'payload'

import { decideEmailResult } from './emailApprovals'
import { decideDraftResult } from './hq'
import type { Channel, Decision } from './hqClaim'
import { decidePublishResult } from './publishRequests'
import { decideSpendResult } from './spendApprovals'
import { ownerChatId, resolveButtons, telegramConfigured } from './telegram'
import { decideVoteBroadcastResult, decideVoteResult } from './voteWhatsapp'

/**
 * The one way an approval is decided, from either channel.
 *
 * The Telegram buttons (lib/telegramBot.ts) and the HQ inbox
 * (/admin/hq/inbox, app/api/hq/inbox/decide) both call `decide`. Each kind
 * then runs its own single implementation (`decideDraftResult` in lib/hq.ts
 * and so on), which:
 *
 *   - acts only on an item that is still pending, claimed in one conditional
 *     UPDATE (lib/hqClaim.ts), so a tap in Telegram and one in the inbox can
 *     never both schedule, publish, send or run anything;
 *   - from the inbox, refuses unless the item still hashes to what the card
 *     showed (`hash`); from Telegram, keeps the checks it always had.
 *
 * After the inbox decides, the item's Telegram message loses its buttons and
 * gets a reply saying so, so it isn't tapped there too.
 *
 * Nothing here is reachable over MCP: there is no tool for it, on purpose.
 */

export const APPROVAL_KINDS = ['social', 'publish', 'spend', 'email', 'vote', 'vote-result'] as const
export type ApprovalKind = (typeof APPROVAL_KINDS)[number]
export type ApprovalAction = 'approve' | 'reject'

export const isApprovalKind = (k: unknown): k is ApprovalKind => (APPROVAL_KINDS as readonly unknown[]).includes(k)

export type DecideInput = {
  kind: ApprovalKind
  /** The item's id; for `vote` and `vote-result`, the poll's. */
  id: number
  action: ApprovalAction
  channel: Channel
  /** Required from the inbox: the hash its card rendered. */
  hash?: string
  now?: Date
}

/** What the owner sees on each button, per kind: [approve, reject]. */
export const ACTION_LABELS: Record<ApprovalKind, [string, string]> = {
  social: ['Approve', 'Reject'],
  publish: ['Publish', 'Reject'],
  spend: ['Yes, run it', 'No'],
  email: ['Send it', "Don't send"],
  vote: ['Send', 'Skip'],
  'vote-result': ['Send winner', 'Skip'],
}

export async function decide(payload: Payload, input: DecideInput): Promise<Decision> {
  const { kind, id, action, channel, now = new Date() } = input
  if (channel === 'hq' && !input.hash) {
    return { text: 'Missing the content hash: reload the inbox.', decided: false }
  }
  const opts = { channel, hash: channel === 'hq' ? input.hash : undefined }
  const yes = action === 'approve'

  let result: Decision
  switch (kind) {
    case 'social':
      result = await decideDraftResult(payload, id, action, opts)
      break
    case 'publish':
      result = await decidePublishResult(payload, id, yes ? 'publish' : 'reject', now, opts)
      break
    case 'spend':
      result = await decideSpendResult(payload, id, yes ? 'approve' : 'decline', now, opts)
      break
    case 'email':
      result = await decideEmailResult(payload, id, yes ? 'send' : 'decline', now, opts)
      break
    case 'vote':
      result = await decideVoteBroadcastResult(payload, id, yes ? 'send' : 'skip', now, opts)
      break
    case 'vote-result':
      result = await decideVoteResult(payload, id, yes ? 'send' : 'skip', now, opts)
      break
  }

  if (channel === 'hq' && result.decided && result.telegramMessageId && telegramConfigured()) {
    const label = yes ? `✅ ${ACTION_LABELS[kind][0]} — done in HQ` : `✖️ ${ACTION_LABELS[kind][1]} — done in HQ`
    await resolveButtons(ownerChatId()!, result.telegramMessageId, `<b>${label}</b>\n${result.text}`).catch((err) =>
      console.error('[hq] could not close the Telegram message:', err instanceof Error ? err.message : err),
    )
  }
  return result
}

/** Telegram's outcomes are HTML; the inbox shows them as plain text. */
export function plainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}
