import type { CollectionSlug, GlobalSlug, Payload } from 'payload'

import type { HqPublishRequest } from '../payload-types'
import { recordEvent } from './hq'
import { changedText, claimStatus, fingerprint, type DecideOpts, type Decision } from './hqClaim'
import { pushOwner } from './hqPush'
import { clip, esc, ownerChatId, resolveButtons, sendMessage, telegramConfigured, type InlineKeyboard } from './telegram'

/**
 * Drafts are free; going live needs the owner.
 *
 *   1. Claude saves drafts of site content over MCP (`draft: true` is enforced,
 *      see `mcpDraftsOnly`). Nothing it saves is visible.
 *   2. `hqRequestPublish` puts the difference between the live page and the
 *      draft in front of the owner in Telegram, with Publish / Reject.
 *   3. Publish publishes exactly that draft. If the draft changed after the
 *      preview, nothing is published and the current version is sent instead.
 *
 * The tap is the permission: the webhook only acts for the owner's Telegram
 * account, behind Telegram's secret header, and no MCP tool can mark a request
 * approved (`hq-publish-requests` is not exposed over MCP).
 */

export const PUBLISHABLE = ['events', 'weekly-events', 'stories', 'spotlights', 'listings', 'promotions', 'rankings', 'story-polls'] as const
export type Publishable = (typeof PUBLISHABLE)[number]

/**
 * Globals with drafts, published the same way. A global is one document, so
 * it has no id: its requests carry `targetId: 'global'`.
 */
export const PUBLISHABLE_GLOBALS = ['link-page'] as const
export type PublishableGlobal = (typeof PUBLISHABLE_GLOBALS)[number]
const GLOBAL_ID = 'global'
const isGlobal = (slug: string): slug is PublishableGlobal => (PUBLISHABLE_GLOBALS as readonly string[]).includes(slug)

const LOCALES = ['es', 'en'] as const
type Locale = (typeof LOCALES)[number]
type Doc = Record<string, unknown>

const REQUEST_TTL_MS = 72 * 3_600_000
const META = new Set(['id', 'createdAt', 'updatedAt', '_status'])

/* ------------------------------------------------------------------------ */
/* What the owner reads                                                      */
/* ------------------------------------------------------------------------ */

/** Every string inside a value — how a story's blocks read as text. */
function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out))
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) if (k !== 'id' && k !== 'blockType') strings(x, out)
  }
  return out
}

export function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '∅'
  if (typeof v === 'string') return clip(v, 220)
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v) && v.some((x) => x && typeof x === 'object' && 'blockType' in x)) {
    return clip(
      v.map((b) => `[${(b as { blockType: string }).blockType}] ${strings(b).join(' / ')}`).join(' ¶ '),
      400,
    )
  }
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return clip(v.join(' · '), 400)
  // Rows of an array field, e.g. opening hours: "Friday, Saturday 07:00 23:00 | …".
  if (Array.isArray(v) && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
    return clip(
      v
        .map((row) =>
          Object.entries(row as Doc)
            .filter(([k, x]) => k !== 'id' && x !== null && x !== undefined && x !== '' && !(Array.isArray(x) && !x.length))
            // Rows inside rows (the link page's buttons inside its sections) read
            // as their words, not "[object Object]".
            .map(([, x]) =>
              Array.isArray(x)
                ? x.some((y) => y && typeof y === 'object')
                  ? `[${strings(x).join(', ')}]`
                  : x.join(', ')
                : typeof x === 'object'
                  ? JSON.stringify(x)
                  : String(x),
            )
            .join(' '),
        )
        .join(' | '),
      400,
    )
  }
  return clip(JSON.stringify(v), 220)
}

/** Array rows get fresh ids on every save, so rows compare by what they say. */
function withoutIds(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(withoutIds)
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'id').map(([k, x]) => [k, withoutIds(x)]))
  }
  return v
}

/** Empty is empty, whichever way Payload stores it. */
const norm = (v: unknown) => (v === undefined || v === '' || (Array.isArray(v) && !v.length) ? null : v)
const same = (a: unknown, b: unknown) => JSON.stringify(norm(withoutIds(a))) === JSON.stringify(norm(withoutIds(b)))

type FieldDef = { name: string; type?: string; localized?: boolean; flattenedFields?: FieldDef[] }

/** A field that is translated, or holds something that is, needs a line per language. */
const translated = (f: FieldDef): boolean => Boolean(f.localized || f.flattenedFields?.some(translated))

/**
 * One line per field that differs between the live page and the draft,
 * looking inside groups: a listing's whole `detail` group as one line was an
 * unreadable blob, and since the group itself isn't translated, a change to
 * the Spanish story or day labels inside it never showed at all.
 *
 * `live → draft`, per language for translated fields and once for the rest —
 * plus a warning for the changes that can do damage.
 */
export function diffLines(
  collection: string,
  fields: FieldDef[],
  live: Partial<Record<Locale, Doc>>,
  draft: Partial<Record<Locale, Doc>>,
): { lines: string[]; warnings: string[] } {
  const lines: string[] = []
  const warnings = new Set<string>()
  const isNew = !live.es && !live.en
  const walk = (defs: FieldDef[], prefix: string, at: (doc: Doc | undefined) => Doc | undefined) => {
    for (const f of defs) {
      if (META.has(f.name)) continue
      if (f.type === 'group' && f.flattenedFields) {
        walk(f.flattenedFields, `${prefix}${f.name}.`, (doc) => at(doc)?.[f.name] as Doc | undefined)
        continue
      }
      const name = prefix + f.name
      if (f.type === 'array' && !translated(f) && f.flattenedFields?.some((x) => x.type === 'array')) {
        // Rows holding rows (the link page's sections and their buttons) are
        // too long to show whole: one line per row that changed.
        const rows = (d?: Doc) => (at(d)?.[f.name] as Doc[] | null | undefined) ?? []
        rowLines(lines, name, f.flattenedFields, rows(live[LOCALES[0]]), rows(draft[LOCALES[0]]))
        continue
      }
      for (const locale of translated(f) ? LOCALES : ([LOCALES[0]] as const)) {
        const next = at(draft[locale])?.[f.name]
        const prev = at(live[locale])?.[f.name]
        if (same(prev, next) || (isNew && norm(next) === null)) continue
        const tag = translated(f) ? ` (${locale})` : ''
        lines.push(isNew ? `• ${name}${tag}: ${formatValue(next)}` : `• ${name}${tag}: ${formatValue(prev)} → ${formatValue(next)}`)
        if (name === 'slug' && !isNew) warnings.add('⚠️ Changes the URL — existing links to this page will break.')
        if (collection === 'listings' && name === 'publicationStatus') {
          warnings.add(
            next === 'ready'
              ? '⚠️ Marks the listing "ready": that claims every field traces to a real source.'
              : '⚠️ Changes how sourced this listing is marked.',
          )
        }
      }
    }
  }
  walk(fields, '', (doc) => doc)
  return { lines, warnings: [...warnings] }
}

/** What a row is called in a preview line: its Spanish title or label. */
const rowName = (row: Doc) => {
  const t = row.titleEs ?? row.labelEs ?? row.title ?? row.label
  return typeof t === 'string' && t ? ` “${t}”` : ''
}

/**
 * Compares rows by position: `sections[5] “Síguenos” › buttons[3] “Facebook”.url: … → …`.
 * A row added or removed is one line with the whole row.
 */
function rowLines(out: string[], name: string, defs: FieldDef[], prev: Doc[], next: Doc[]) {
  for (let i = 0; i < Math.max(prev.length, next.length); i++) {
    const p = prev[i]
    const q = next[i]
    const label = `${name}[${i + 1}]${rowName(q ?? p)}`
    if (!p) out.push(`• ${label}: added: ${formatValue([q])}`)
    else if (!q) out.push(`• ${label}: removed: ${formatValue([p])}`)
    else {
      for (const f of defs) {
        if (f.name === 'id') continue
        if (f.type === 'array' && f.flattenedFields) {
          rowLines(out, `${label} › ${f.name}`, f.flattenedFields, (p[f.name] as Doc[]) ?? [], (q[f.name] as Doc[]) ?? [])
        } else if (!same(p[f.name], q[f.name])) {
          out.push(`• ${label}.${f.name}: ${formatValue(p[f.name])} → ${formatValue(q[f.name])}`)
        }
      }
    }
  }
}

/* ------------------------------------------------------------------------ */
/* Reading drafts and live pages                                             */
/* ------------------------------------------------------------------------ */

async function readBoth(payload: Payload, collection: Publishable | PublishableGlobal, id: string | number) {
  const live: Partial<Record<Locale, Doc>> = {}
  const draft: Partial<Record<Locale, Doc>> = {}
  for (const locale of LOCALES) {
    if (isGlobal(collection)) {
      const args = { slug: collection as GlobalSlug, locale, fallbackLocale: false as never, depth: 0, overrideAccess: true }
      const main = (await payload.findGlobal({ ...args, draft: false })) as unknown as Doc
      if (main._status === 'published') live[locale] = main
      draft[locale] = (await payload.findGlobal({ ...args, draft: true })) as unknown as Doc
      continue
    }
    const args = {
      collection: collection as CollectionSlug,
      id,
      locale,
      fallbackLocale: false as never,
      depth: 0,
      overrideAccess: true,
    }
    const main = (await payload.findByID({ ...args, draft: false }).catch(() => null)) as Doc | null
    if (!main) throw new Error(`No ${collection} document with id ${id}.`)
    // A page that was never published has no live version: its main row is
    // the draft itself.
    if (main._status === 'published') live[locale] = main
    draft[locale] = (await payload.findByID({ ...args, draft: true })) as unknown as Doc
  }
  return { live, draft }
}

/** The latest version of a document or a global, drafts included. */
async function latestDraft(payload: Payload, collection: string, id: string | number): Promise<Doc | null> {
  if (isGlobal(collection)) {
    return (await payload
      .findGlobal({ slug: collection as GlobalSlug, draft: true, depth: 0, overrideAccess: true })
      .catch(() => null)) as Doc | null
  }
  return (await payload
    .findByID({ collection: collection as CollectionSlug, id, draft: true, depth: 0, overrideAccess: true })
    .catch(() => null)) as Doc | null
}

const titleOf = (d?: Doc) => {
  const t = d?.title ?? d?.name ?? d?.slug
  return typeof t === 'string' ? t : ''
}

/**
 * Whether a document's newest version is a draft nobody has published. The
 * seed checks this before writing, because an update publishes on top of the
 * latest version — a pending draft would go live without the owner's tap.
 */
export async function hasPendingDraft(payload: Payload, collection: CollectionSlug, id: number | string): Promise<boolean> {
  const latest = (await payload.findByID({ collection, id, draft: true, depth: 0, overrideAccess: true })) as { _status?: string }
  return latest?._status === 'draft'
}

/* ------------------------------------------------------------------------ */
/* Request                                                                   */
/* ------------------------------------------------------------------------ */

const keyboard = (id: number): InlineKeyboard => ({
  inline_keyboard: [
    [
      { text: '🌐 Publish', callback_data: `pb:a:${id}` },
      { text: '✖️ Reject', callback_data: `pb:r:${id}` },
    ],
  ],
})

export function parsePublishCallback(data: string | undefined): { action: 'publish' | 'reject'; id: number } | null {
  const m = /^pb:([ar]):(\d+)$/.exec(data ?? '')
  return m ? { action: m[1] === 'a' ? 'publish' : 'reject', id: Number(m[2]) } : null
}

const setRequest = (payload: Payload, id: number, data: Partial<HqPublishRequest>) =>
  payload.update({ collection: 'hq-publish-requests', id, data, overrideAccess: true })

/**
 * Ask the owner to publish a document's current draft. Publishes nothing.
 * Throws a plain-language error for anything refused.
 */
export async function requestPublish(
  payload: Payload,
  input: { collection: string; id?: string | number; reason?: string },
  now: Date = new Date(),
) {
  const allowed = [...PUBLISHABLE, ...PUBLISHABLE_GLOBALS] as readonly string[]
  if (!allowed.includes(input.collection)) {
    throw new Error(`"${input.collection}" can't be published this way. Allowed: ${allowed.join(', ')}.`)
  }
  const collection = input.collection as Publishable | PublishableGlobal
  const global = isGlobal(collection)
  if (global) input = { ...input, id: GLOBAL_ID }
  if (input.id === undefined || input.id === '') throw new Error('Give the id of the document to publish.')
  const id = input.id
  if (!telegramConfigured()) throw new Error('Telegram is not configured, so the owner cannot be asked. Nothing was filed.')

  const { live, draft } = await readBoth(payload, collection, id)
  const isNew = !live.es && !live.en
  if (!isNew && draft.es?._status === 'published') throw new Error('Nothing to publish: the live page is the latest version.')

  const fields = (
    global ? payload.config.globals.find((g) => g.slug === collection)!.flattenedFields : payload.collections[collection].config.flattenedFields
  ) as FieldDef[]
  const { lines, warnings } = diffLines(collection, fields, live, draft)
  if (!isNew && !lines.length) throw new Error('Nothing to publish: the draft matches the live page.')

  const name = titleOf(draft.es) || titleOf(draft.en)
  const label = global
    ? `${isNew ? 'New' : 'Changes to'} the ${collection}`
    : `${isNew ? 'New' : 'Changes to'} ${collection} #${id}${name ? ` “${name}”` : ''}`
  const older = await payload.find({
    collection: 'hq-publish-requests',
    where: {
      and: [
        { collection: { equals: collection } },
        { targetId: { equals: String(id) } },
        { status: { equals: 'pending' } },
      ],
    },
    depth: 0,
    limit: 20,
    overrideAccess: true,
  })

  const request = await payload.create({
    collection: 'hq-publish-requests',
    data: {
      status: 'pending',
      title: label,
      collection,
      targetId: String(id),
      draftStamp: String(draft.es?.updatedAt ?? ''),
      reason: input.reason?.slice(0, 500),
      preview: [...warnings, ...lines].join('\n'),
      expiresAt: new Date(now.getTime() + REQUEST_TTL_MS).toISOString(),
    },
    overrideAccess: true,
  })

  const admin = process.env.BETTER_AUTH_URL
    ? `\n<a href="${esc(`${process.env.BETTER_AUTH_URL}/admin/${global ? `globals/${collection}` : `collections/${collection}/${id}`}`)}">Open the draft in the admin</a>`
    : ''
  const text = [
    `<b>🌐 Publish? #${request.id}</b>`,
    esc(label),
    ...(input.reason ? [`<i>${esc(clip(input.reason, 300))}</i>`] : []),
    ...warnings.map(esc),
    '',
    ...lines.map(esc),
  ].join('\n') + admin

  let sent: { message_id: number }
  try {
    sent = await sendMessage(text, { keyboard: keyboard(request.id) })
  } catch (err) {
    // The owner never saw it: close it and leave any older request alone.
    await setRequest(payload, request.id, { status: 'failed', error: 'Could not reach Telegram.' })
    throw new Error(`Could not reach the owner on Telegram, so nothing was filed (${err instanceof Error ? err.message : err}).`)
  }
  await setRequest(payload, request.id, { telegramMessageId: sent.message_id })
  pushOwner(payload, { title: `🌐 Publish request #${request.id}`, body: label, tag: `publish-${request.id}` })

  // Only one live question per page: an older preview can't be approved.
  for (const old of older.docs) {
    // Only if still pending: one the owner just decided keeps its answer.
    if (!(await claimStatus(payload, 'hq-publish-requests', old.id, 'superseded'))) continue
    if (old.telegramMessageId) {
      await resolveButtons(ownerChatId()!, old.telegramMessageId, `Replaced by #${request.id}.`).catch(() => undefined)
    }
  }

  await recordEvent(payload, {
    type: 'site.publish_requested',
    summary: `Claude asked to publish: ${label}`,
    refCollection: 'hq-publish-requests',
    refId: request.id,
  })
  return { requestId: request.id, title: label, changes: lines.length, expiresAt: request.expiresAt }
}

/* ------------------------------------------------------------------------ */
/* Publish / Reject (the owner's tap)                                        */
/* ------------------------------------------------------------------------ */

const deciding = new Set<number>()

/**
 * The owner's answer. Returns the one-line outcome for Telegram. One process
 * serves every request (SQLite pins the service to a single instance), so the
 * in-memory guard stops a double tap publishing twice.
 */
export async function decidePublish(
  payload: Payload,
  id: number,
  action: 'publish' | 'reject',
  now: Date = new Date(),
  opts: DecideOpts = {},
): Promise<string> {
  return (await decidePublishResult(payload, id, action, now, opts)).text
}

/** `decidePublish` with what happened (lib/approvals.ts): Telegram and the HQ inbox both land here. */
export async function decidePublishResult(
  payload: Payload,
  id: number,
  action: 'publish' | 'reject',
  now: Date = new Date(),
  opts: DecideOpts = {},
): Promise<Decision> {
  if (deciding.has(id)) return { text: `#${id} is already being handled.`, decided: false }
  deciding.add(id)
  try {
    return await decide(payload, id, action, now, opts)
  } finally {
    deciding.delete(id)
  }
}

/**
 * What the inbox card shows and its hash binds: the request (its change list
 * and the draft version it was made from). The draft itself is checked
 * against `draftStamp` at Publish, as from Telegram.
 */
export function publishFingerprint(
  r: Pick<HqPublishRequest, 'id' | 'collection' | 'targetId' | 'draftStamp' | 'title' | 'preview'>,
): string {
  return fingerprint(['publish', r.id, r.collection, r.targetId, r.draftStamp ?? null, r.title ?? null, r.preview ?? null])
}

async function decide(payload: Payload, id: number, action: 'publish' | 'reject', now: Date, opts: DecideOpts): Promise<Decision> {
  const r = await payload
    .findByID({ collection: 'hq-publish-requests', id, depth: 0, overrideAccess: true })
    .catch(() => null)
  const no = (text: string): Decision => ({ text, decided: false, telegramMessageId: r?.telegramMessageId })
  const yes = (text: string): Decision => ({ text, decided: true, telegramMessageId: r?.telegramMessageId })
  if (!r) return no(`No publish request #${id}.`)
  if (r.status !== 'pending') return no(`#${id} is already ${r.status}.`)
  if (r.expiresAt && new Date(r.expiresAt).getTime() < now.getTime()) {
    await claimStatus(payload, 'hq-publish-requests', id, 'expired')
    return no(`#${id} expired. Ask Claude to request it again.`)
  }
  if (opts.hash !== undefined && opts.hash !== publishFingerprint(r)) return no(changedText(`Request #${id}`))
  const lost = async () => {
    const again = await payload.findByID({ collection: 'hq-publish-requests', id, depth: 0, overrideAccess: true }).catch(() => null)
    return no(`#${id} is already ${again?.status ?? 'handled'}.`)
  }

  if (action === 'reject') {
    if (!(await claimStatus(payload, 'hq-publish-requests', id, 'rejected'))) return lost()
    await recordEvent(payload, { type: 'site.publish_rejected', summary: `Rejected: ${r.title ?? ''}`, refCollection: 'hq-publish-requests', refId: id })
    return yes(`✖️ Not published. The draft stays a draft.`)
  }

  const collection = r.collection as Publishable | PublishableGlobal
  const latest = await latestDraft(payload, collection, r.targetId)
  if (!latest) {
    if (!(await claimStatus(payload, 'hq-publish-requests', id, 'failed'))) return lost()
    await setRequest(payload, id, { error: 'The document no longer exists.' })
    return yes(`#${id}: the document no longer exists.`)
  }
  if (String(latest.updatedAt ?? '') !== (r.draftStamp ?? '')) {
    // Edited after this preview: show what would actually go out instead.
    if (!(await claimStatus(payload, 'hq-publish-requests', id, 'stale'))) return lost()
    try {
      const again = await requestPublish(payload, { collection, id: r.targetId, reason: r.reason ?? undefined })
      return yes(`The draft changed after this preview, so nothing was published. The current version is #${again.requestId}.`)
    } catch (err) {
      return yes(`The draft changed after this preview, so nothing was published (${esc(err instanceof Error ? err.message : String(err))}).`)
    }
  }

  // pending → published before the publish itself, in one statement, so a
  // second tap (either channel) can't publish again; set back to failed below
  // if the publish doesn't go through.
  if (!(await claimStatus(payload, 'hq-publish-requests', id, 'published'))) return lost()
  try {
    // Publishing builds on the latest version — the draft just checked — so
    // this publishes exactly what the owner was shown, in every language.
    if (isGlobal(collection)) {
      await payload.updateGlobal({
        slug: collection as GlobalSlug,
        data: { _status: 'published' } as never,
        draft: false,
        depth: 0,
        overrideAccess: true,
      })
    } else {
      await payload.update({
        collection: collection as CollectionSlug,
        id: r.targetId,
        data: { _status: 'published' } as never,
        draft: false,
        depth: 0,
        overrideAccess: true,
      })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await setRequest(payload, id, { status: 'failed', error: message })
    return yes(`⚠️ Not published: ${esc(message)}`)
  }

  if (r.error) await setRequest(payload, id, { error: null })
  await recordEvent(payload, {
    type: 'site.published',
    summary: `Published: ${r.title ?? ''}`,
    refCollection: collection,
    refId: r.targetId,
  })
  return yes(`🌐 Published: ${esc(r.title ?? '')}`)
}

/** Where a request stands, for Claude. */
export async function publishStatus(payload: Payload, id: number) {
  const r = await payload
    .findByID({ collection: 'hq-publish-requests', id, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!r) return { requestId: id, status: 'not found' }
  return { requestId: r.id, title: r.title, status: r.status, error: r.error ?? null }
}
