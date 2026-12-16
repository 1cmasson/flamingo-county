import { createHash } from 'node:crypto'
import { sql, type SQLiteAdapter } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

/* ------------------------------------------------------------------------ */
/* Shared shapes for the owner's decisions (lib/approvals.ts)               */
/* ------------------------------------------------------------------------ */

/** Where the owner tapped. Telegram keeps its own checks; the inbox sends the hash it rendered. */
export type Channel = 'telegram' | 'hq'

export type DecideOpts = {
  channel?: Channel
  /**
   * The content hash the HQ inbox card showed. When given, the item must still
   * hash to it, or nothing happens. Telegram passes none: its own binding
   * (the previewed hash, the draft stamp) applies as before.
   */
  hash?: string
}

/** What a decision did. `decided` is true only if this call moved the item. */
export type Decision = {
  text: string
  decided: boolean
  /** The item's Telegram message, if it has one, so the other channel can be closed. */
  telegramMessageId?: number | null
  /** WhatsApp sends: how many failed, for a retry button. */
  retry?: number
}

/** sha256 of the parts, as JSON. The inbox renders it; the decision compares it. */
export function fingerprint(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}

/** The inbox's answer when the item no longer matches the card it showed. */
export const changedText = (what: string) =>
  `${what} changed after you opened it, so nothing happened. Reload the inbox and look again.`

/* ------------------------------------------------------------------------ */
/* Atomic claims                                                             */
/* ------------------------------------------------------------------------ */

/**
 * The one step that makes an approval happen at most once, whichever channel
 * the owner taps in (Telegram or the HQ inbox) and however many times.
 *
 * A single conditional UPDATE: the row moves from `from` (normally `pending`)
 * to `to` only if it is still in `from` when SQLite runs the statement, and
 * the affected-row count says whether this call won. Two taps racing — in
 * one channel, in two, or a webhook redelivered — cannot both see "won".
 * Payload's own `update({ where })` reads and then writes, so it can't give
 * that guarantee; the in-memory locks beside each caller still stop a double
 * tap early, but this is what holds.
 *
 * `unchangedSince` (an `updatedAt` read with the content that was checked)
 * also refuses the claim if the row was edited after that read, so what the
 * owner approved is exactly what was checked.
 *
 * The write skips Payload's hooks on purpose: a status claim is HQ's own
 * bookkeeping (the same reason those writes pass `HQ_INTERNAL`). Everything
 * after the claim goes through the local API as before.
 */
export const CLAIM_TABLES = {
  'hq-social-drafts': 'hq_social_drafts',
  'hq-publish-requests': 'hq_publish_requests',
  'hq-spend-approvals': 'hq_spend_approvals',
  'hq-email-approvals': 'hq_email_approvals',
} as const

export type ClaimCollection = keyof typeof CLAIM_TABLES

export async function claimStatus(
  payload: Payload,
  collection: ClaimCollection,
  id: number,
  to: string,
  opts: { from?: string; unchangedSince?: string | null } = {},
): Promise<boolean> {
  const table = sql.identifier(CLAIM_TABLES[collection])
  const from = opts.from ?? 'pending'
  const now = new Date().toISOString()
  const since = opts.unchangedSince ? sql` AND updated_at = ${opts.unchangedSince}` : sql``
  const db = (payload.db as unknown as SQLiteAdapter).drizzle
  const res = (await db.run(
    sql`UPDATE ${table} SET status = ${to}, updated_at = ${now} WHERE id = ${id} AND status = ${from}${since}`,
  )) as unknown as { rowsAffected?: number; changes?: number }
  return (res.rowsAffected ?? res.changes ?? 0) === 1
}

/**
 * The per-person version for WhatsApp sends: mark one opt-in row as sent this
 * poll's message only if it hasn't been, in the same statement. Returns
 * whether this call marked it (and so may send).
 */
export async function claimOptinSend(
  payload: Payload,
  rowId: number,
  pollId: number,
  column: 'last_poll_sent_id' | 'last_result_sent_id',
  at?: string,
): Promise<boolean> {
  const col = sql.identifier(column)
  const stamp = column === 'last_poll_sent_id' && at ? sql`, last_poll_sent_at = ${at}` : sql``
  const db = (payload.db as unknown as SQLiteAdapter).drizzle
  const res = (await db.run(
    sql`UPDATE vote_whatsapp_optins SET ${col} = ${pollId}${stamp}, updated_at = ${new Date().toISOString()}
        WHERE id = ${rowId} AND status = 'active' AND (${col} IS NULL OR ${col} != ${pollId})`,
  )) as unknown as { rowsAffected?: number; changes?: number }
  return (res.rowsAffected ?? res.changes ?? 0) === 1
}

/**
 * Note the Telegram message an `hq-events` offer went out in, without
 * touching the rest of its `data` (a tap may already be changing its state).
 */
export async function setEventMessageId(payload: Payload, eventId: number, messageId: number): Promise<void> {
  const db = (payload.db as unknown as SQLiteAdapter).drizzle
  await db.run(
    sql`UPDATE hq_events SET data = json_set(COALESCE(data, '{}'), '$.telegramMessageId', ${messageId}) WHERE id = ${eventId}`,
  )
}

/**
 * The same for an offer that lives on an `hq-events` row (the WhatsApp vote
 * offers keep their state in `data`): set `data[key]` to `to` only if it is
 * still `from` (`null` = not set yet). Returns whether this call moved it.
 */
export async function claimEventData(
  payload: Payload,
  eventId: number,
  key: 'state' | 'resultState',
  from: string | null,
  to: string,
): Promise<boolean> {
  const path = key === 'state' ? '$.state' : '$.resultState'
  const now = new Date().toISOString()
  const was = from === null ? sql`json_extract(data, ${path}) IS NULL` : sql`json_extract(data, ${path}) = ${from}`
  const db = (payload.db as unknown as SQLiteAdapter).drizzle
  const res = (await db.run(
    sql`UPDATE hq_events SET data = json_set(COALESCE(data, '{}'), ${path}, ${to}), updated_at = ${now} WHERE id = ${eventId} AND ${was}`,
  )) as unknown as { rowsAffected?: number; changes?: number }
  return (res.rowsAffected ?? res.changes ?? 0) === 1
}
