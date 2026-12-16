// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'

import { POST as decideRoute } from '@/app/api/hq/inbox/decide/route'
import { POST as pushRoute } from '@/app/api/hq/push/route'
import { decide, plainText } from '@/lib/approvals'
import { loadApprovals } from '@/lib/approvalsInbox'
import { decideDraft, draftFingerprint } from '@/lib/hq'
import { claimStatus } from '@/lib/hqClaim'
import { csrfToken } from '@/lib/hqOwner'
import { setPushSender, settlePushes } from '@/lib/hqPush'
import { hqMcpTools } from '@/lib/mcpTools'
import { requestSpend, spendFingerprint } from '@/lib/spendApprovals'
import { handleUpdate } from '@/lib/telegramBot'
import type { User } from '@/payload-types'
import { makeHqMedia } from './helpers/facebook'

/**
 * The HQ approvals inbox (/admin/hq/inbox) and the one decision path it
 * shares with Telegram (lib/approvals.ts): at most once across both
 * channels, bound to the hash the card showed, and only for the owner's own
 * browser session.
 */

const OWNER_CHAT = 1001
const SITE = 'http://localhost:3000'
const CMD = 'python3 scripts/gen_image.py --approve inbox-test 2'

function fakeTelegram() {
  const sent: { method: string; body: Record<string, unknown> }[] = []
  let messageId = 900
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const method = String(input).split('/').pop()!
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
      sent.push({ method, body })
      return Response.json({ ok: true, result: { message_id: ++messageId } })
    }),
  )
  return { sent, messages: () => sent.filter((s) => s.method === 'sendMessage').map((s) => String(s.body.text)) }
}

describe('the HQ approvals inbox', () => {
  let payload: Payload
  let owner: User
  let other: User
  let ownerCookie: string
  let otherCookie: string
  let keyId: number | undefined
  const apiKey = randomBytes(24).toString('hex')
  const stamp = Date.now()
  const ownerEmail = `inbox-owner-${stamp}@example.com`
  const otherEmail = `inbox-other-${stamp}@example.com`
  const password = 'not-a-real-password-1'

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    owner = await payload.create({ collection: 'users', data: { email: ownerEmail, password }, overrideAccess: true })
    other = await payload.create({ collection: 'users', data: { email: otherEmail, password }, overrideAccess: true })
    const a = await payload.login({ collection: 'users', data: { email: ownerEmail, password } })
    const b = await payload.login({ collection: 'users', data: { email: otherEmail, password } })
    ownerCookie = `payload-token=${a.token}`
    otherCookie = `payload-token=${b.token}`
    const key = await payload.create({
      collection: 'payload-mcp-api-keys',
      data: { user: owner.id, label: 'inbox test', enableAPIKey: true, apiKey } as never,
      overrideAccess: true,
    })
    keyId = key.id
  })

  beforeEach(() => {
    process.env.TELEGRAM_BOT_TOKEN = 'test-token'
    process.env.TELEGRAM_OWNER_CHAT_ID = String(OWNER_CHAT)
    process.env.HQ_OWNER_EMAIL = ownerEmail.toUpperCase() // matched without case
  })

  afterEach(async () => {
    vi.unstubAllGlobals()
    setPushSender()
    for (const k of ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_OWNER_CHAT_ID', 'HQ_OWNER_EMAIL', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'])
      delete process.env[k]
    await payload.delete({ collection: 'hq-spend-approvals', where: { id: { exists: true } }, overrideAccess: true })
    await payload.delete({ collection: 'hq-push-subscriptions', where: { id: { exists: true } }, overrideAccess: true })
  })

  afterAll(async () => {
    if (!payload) return
    await payload.delete({ collection: 'hq-events', where: { type: { like: 'spend.' } }, overrideAccess: true })
    await payload.delete({ collection: 'hq-social-drafts', where: { caption: { like: 'INBOX TEST' } }, overrideAccess: true })
    if (keyId) await payload.delete({ collection: 'payload-mcp-api-keys', id: keyId, overrideAccess: true })
    for (const u of [owner, other]) if (u) await payload.delete({ collection: 'users', id: u.id, overrideAccess: true })
  })

  const spendRow = (id: number) => payload.findByID({ collection: 'hq-spend-approvals', id, depth: 0, overrideAccess: true })
  const newSpend = async () => (await requestSpend(payload, { command: CMD, reason: 'inbox test', cost: 'about $0.10' })).requestId

  /* --------------------------------------------------------- at most once */

  describe('one decision, whichever channel and however many taps', () => {
    it('the claim is a single conditional update: two at once, one wins', async () => {
      fakeTelegram()
      const id = await newSpend()
      const wins = await Promise.all([1, 2, 3].map(() => claimStatus(payload, 'hq-spend-approvals', id, 'approved')))
      expect(wins.filter(Boolean)).toHaveLength(1)
      expect((await spendRow(id)).status).toBe('approved')
    })

    it('deciding twice from the inbox is a no-op the second time', async () => {
      fakeTelegram()
      const id = await newSpend()
      const hash = spendFingerprint(await spendRow(id))
      const first = await decide(payload, { kind: 'spend', id, action: 'approve', channel: 'hq', hash })
      const second = await decide(payload, { kind: 'spend', id, action: 'reject', channel: 'hq', hash })
      expect(first).toMatchObject({ decided: true })
      expect(second).toMatchObject({ decided: false })
      expect(second.text).toMatch(/already approved/)
      expect((await spendRow(id)).status).toBe('approved')
      const events = await payload.count({
        collection: 'hq-events',
        where: { and: [{ refCollection: { equals: 'hq-spend-approvals' } }, { refId: { equals: String(id) } }, { type: { equals: 'spend.approved' } }] },
        overrideAccess: true,
      })
      expect(events.totalDocs).toBe(1)
    })

    it('a tap in the inbox closes the Telegram message, and a later Telegram tap does nothing', async () => {
      const tg = fakeTelegram()
      const id = await newSpend()
      const row = await spendRow(id)
      const out = await decide(payload, { kind: 'spend', id, action: 'reject', channel: 'hq', hash: spendFingerprint(row) })
      expect(out.decided).toBe(true)
      // The buttons come off the very message the owner got, with a reply saying where it was decided.
      const cleared = tg.sent.find((s) => s.method === 'editMessageReplyMarkup')
      expect(cleared?.body.message_id).toBe(row.telegramMessageId)
      expect(tg.messages().at(-1)).toMatch(/done in HQ/)

      await handleUpdate(payload, {
        callback_query: { id: 'cb', from: { id: OWNER_CHAT }, data: `sp:a:${id}`, message: { chat: { id: OWNER_CHAT }, message_id: 5 } },
      })
      expect(tg.messages().at(-1)).toMatch(/already declined/)
      expect((await spendRow(id)).status).toBe('declined')
    })

    it('a Telegram tap first leaves the inbox card with nothing to do', async () => {
      fakeTelegram()
      const id = await newSpend()
      const hash = spendFingerprint(await spendRow(id))
      await handleUpdate(payload, {
        callback_query: { id: 'cb', from: { id: OWNER_CHAT }, data: `sp:a:${id}`, message: { chat: { id: OWNER_CHAT }, message_id: 5 } },
      })
      const out = await decide(payload, { kind: 'spend', id, action: 'reject', channel: 'hq', hash })
      expect(out).toMatchObject({ decided: false })
      expect((await spendRow(id)).status).toBe('approved')
      expect((await loadApprovals(payload)).some((c) => c.kind === 'spend' && c.id === id)).toBe(false)
    })

    it('an expired request is left off the inbox', async () => {
      fakeTelegram()
      const id = await newSpend()
      expect((await loadApprovals(payload)).some((c) => c.kind === 'spend' && c.id === id)).toBe(true)
      const later = new Date(Date.now() + 7 * 3_600_000)
      expect((await loadApprovals(payload, later)).some((c) => c.kind === 'spend' && c.id === id)).toBe(false)
    })
  })

  /* ------------------------------------------------------ bound to what he saw */

  describe('bound to the card he saw', () => {
    it('refuses a hash that no longer matches, and changes nothing', async () => {
      fakeTelegram()
      const id = await newSpend()
      const out = await decide(payload, { kind: 'spend', id, action: 'approve', channel: 'hq', hash: 'a'.repeat(64) })
      expect(out.decided).toBe(false)
      expect(plainText(out.text)).toMatch(/changed after you opened it/)
      expect((await spendRow(id)).status).toBe('pending')
    })

    it('refuses an inbox decision with no hash at all', async () => {
      fakeTelegram()
      const id = await newSpend()
      const out = await decide(payload, { kind: 'spend', id, action: 'approve', channel: 'hq' })
      expect(out.decided).toBe(false)
      expect((await spendRow(id)).status).toBe('pending')
    })

    it('a social draft edited after the card was rendered is not approved', async () => {
      // No Telegram for this one: the draft never gets a message, and still shows.
      delete process.env.TELEGRAM_BOT_TOKEN
      const mediaId = await makeHqMedia(payload)
      const draft = await payload.create({
        collection: 'hq-social-drafts',
        data: { caption: 'INBOX TEST first version', platforms: ['instagram'], media: [mediaId], scheduledFor: new Date(Date.now() + 86_400_000).toISOString() },
        overrideAccess: true,
      })
      // Listed by status, not by Telegram message.
      const card = (await loadApprovals(payload)).find((c) => c.kind === 'social' && c.id === draft.id)
      expect(card).toBeDefined()
      expect(card!.telegram).toBe(false)
      expect(card!.hash).toBe(draftFingerprint(draft))

      await payload.update({ collection: 'hq-social-drafts', id: draft.id, data: { caption: 'INBOX TEST edited' }, overrideAccess: true })
      const out = await decide(payload, { kind: 'social', id: draft.id, action: 'approve', channel: 'hq', hash: card!.hash })
      expect(out.decided).toBe(false)
      expect((await payload.findByID({ collection: 'hq-social-drafts', id: draft.id, overrideAccess: true })).status).toBe('pending')

      // The card for the current version rejects it, once.
      const fresh = (await loadApprovals(payload)).find((c) => c.kind === 'social' && c.id === draft.id)!
      expect((await decide(payload, { kind: 'social', id: draft.id, action: 'reject', channel: 'hq', hash: fresh.hash })).decided).toBe(true)
      expect(await decideDraft(payload, draft.id, 'approve')).toMatch(/already rejected/)
      await payload.delete({ collection: 'hq-media', id: mediaId, overrideAccess: true }).catch(() => undefined)
    })
  })

  /* ------------------------------------------------------------ who may decide */

  describe('the decide endpoint: the owner’s browser session only', () => {
    const call = async (headers: Record<string, string>, body?: Record<string, unknown>) => {
      const res = await decideRoute(
        new Request(`${SITE}/api/hq/inbox/decide`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify(body ?? {}),
        }),
      )
      return { status: res.status, json: (await res.json()) as Record<string, unknown> }
    }
    const ownerToken = () => csrfToken({ id: owner.id, email: ownerEmail })

    it('refuses a call with no session', async () => {
      expect((await call({ origin: SITE })).status).toBe(401)
    })

    it('refuses the MCP API key, as Bearer and as an API-Key header, even with the owner’s cookie', async () => {
      fakeTelegram()
      const id = await newSpend()
      const body = { kind: 'spend', id, action: 'approve', hash: spendFingerprint(await spendRow(id)) }
      expect((await call({ origin: SITE, authorization: `Bearer ${apiKey}` }, body)).status).toBe(403)
      expect((await call({ origin: SITE, authorization: `payload-mcp-api-keys API-Key ${apiKey}` }, body)).status).toBe(403)
      expect(
        (await call({ origin: SITE, authorization: `Bearer ${apiKey}`, cookie: ownerCookie, 'x-hq-csrf': ownerToken() }, body)).status,
      ).toBe(403)
      expect((await spendRow(id)).status).toBe('pending')
    })

    it('refuses another admin user', async () => {
      fakeTelegram()
      const id = await newSpend()
      const body = { kind: 'spend', id, action: 'approve', hash: spendFingerprint(await spendRow(id)) }
      const res = await call({ origin: SITE, cookie: otherCookie, 'x-hq-csrf': csrfToken({ id: other.id, email: otherEmail }) }, body)
      expect(res.status).toBe(403)
      expect((await spendRow(id)).status).toBe('pending')
    })

    it('refuses everyone when HQ_OWNER_EMAIL is not set', async () => {
      delete process.env.HQ_OWNER_EMAIL
      expect((await call({ origin: SITE, cookie: ownerCookie, 'x-hq-csrf': ownerToken() })).status).toBe(403)
    })

    it('refuses the owner from another origin, or without the page’s token', async () => {
      fakeTelegram()
      const id = await newSpend()
      const body = { kind: 'spend', id, action: 'approve', hash: spendFingerprint(await spendRow(id)) }
      expect((await call({ origin: 'https://evil.example', cookie: ownerCookie, 'x-hq-csrf': ownerToken() }, body)).status).toBe(403)
      expect((await call({ cookie: ownerCookie, 'x-hq-csrf': ownerToken() }, body)).status).toBe(403)
      expect((await call({ origin: SITE, cookie: ownerCookie, 'sec-fetch-site': 'cross-site', 'x-hq-csrf': ownerToken() }, body)).status).toBe(403)
      expect((await call({ origin: SITE, cookie: ownerCookie }, body)).status).toBe(403)
      expect((await call({ origin: SITE, cookie: ownerCookie, 'x-hq-csrf': 'wrong' }, body)).status).toBe(403)
      expect((await spendRow(id)).status).toBe('pending')
    })

    it('the owner, same origin, with the token and the hash: decided, once', async () => {
      fakeTelegram()
      const id = await newSpend()
      const headers = { origin: SITE, cookie: ownerCookie, 'x-hq-csrf': ownerToken(), 'sec-fetch-site': 'same-origin' }
      expect((await call(headers, { kind: 'spend', id, action: 'approve' })).status).toBe(400)
      const body = { kind: 'spend', id, action: 'approve', hash: spendFingerprint(await spendRow(id)) }
      const first = await call(headers, body)
      expect(first).toMatchObject({ status: 200, json: { decided: true } })
      expect(String(first.json.text)).not.toMatch(/<[a-z]/i)
      const again = await call(headers, body)
      expect(again).toMatchObject({ status: 200, json: { decided: false } })
      expect((await spendRow(id)).status).toBe('approved')
    })

    it('the alerts endpoint is guarded the same way', async () => {
      process.env.VAPID_PUBLIC_KEY = 'pub'
      process.env.VAPID_PRIVATE_KEY = 'priv'
      process.env.VAPID_SUBJECT = 'mailto:test@example.com'
      const sub = { endpoint: 'https://push.example.com/abc', keys: { p256dh: 'p', auth: 'a' } }
      const post = (headers: Record<string, string>) =>
        pushRoute(new Request(`${SITE}/api/hq/push`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ subscription: sub }) }))
      expect((await post({ origin: SITE, authorization: `Bearer ${apiKey}` })).status).toBe(403)
      expect((await post({ origin: SITE, cookie: otherCookie, 'x-hq-csrf': csrfToken({ id: other.id, email: otherEmail }) })).status).toBe(403)
      expect((await post({ origin: SITE, cookie: ownerCookie, 'x-hq-csrf': ownerToken() })).status).toBe(200)
      expect((await payload.count({ collection: 'hq-push-subscriptions', overrideAccess: true })).totalDocs).toBe(1)
    })

    it('only the push route writes devices: another admin can’t add or see one through the API', async () => {
      const req = { user: { ...other, collection: 'users' } } as never
      await expect(
        payload.create({
          collection: 'hq-push-subscriptions',
          data: { endpoint: 'https://push.example.com/other', p256dh: 'p', auth: 'a' },
          overrideAccess: false,
          req,
        }),
      ).rejects.toThrow()
      await payload.create({ collection: 'hq-push-subscriptions', data: { endpoint: 'https://push.example.com/mine', p256dh: 'p', auth: 'a' }, overrideAccess: true })
      await expect(payload.find({ collection: 'hq-push-subscriptions', overrideAccess: false, req })).rejects.toThrow()
    })

    it('there is no MCP tool that approves or decides', () => {
      const names = hqMcpTools.map((t) => t.name)
      expect(names.filter((n) => /approve|decide|inbox|push/i.test(n))).toEqual([])
    })
  })

  /* ------------------------------------------------------------------ alerts */

  describe('phone alerts', () => {
    it('a new approval item alerts every saved device, beside Telegram; a gone device is forgotten', async () => {
      process.env.VAPID_PUBLIC_KEY = 'pub'
      process.env.VAPID_PRIVATE_KEY = 'priv'
      process.env.VAPID_SUBJECT = 'mailto:test@example.com'
      const got: { endpoint: string; body: string }[] = []
      setPushSender(async (sub, body) => {
        if (sub.endpoint.endsWith('/gone')) throw Object.assign(new Error('gone'), { statusCode: 410 })
        got.push({ endpoint: sub.endpoint, body })
        return { statusCode: 201 }
      })
      for (const end of ['phone', 'gone']) {
        await payload.create({
          collection: 'hq-push-subscriptions',
          data: { endpoint: `https://push.example.com/${end}`, p256dh: 'p', auth: 'a' },
          overrideAccess: true,
        })
      }
      const tg = fakeTelegram()
      const id = await newSpend()
      await settlePushes()
      expect(tg.messages()).toHaveLength(1) // Telegram still gets it
      expect(got).toHaveLength(1)
      const msg = JSON.parse(got[0].body)
      expect(msg).toMatchObject({ title: `💸 Paid step #${id} waiting`, url: '/admin/hq/inbox' })
      // Short on purpose: never the command itself.
      expect(got[0].body).not.toContain(CMD)
      const left = await payload.find({ collection: 'hq-push-subscriptions', overrideAccess: true })
      expect(left.docs.map((d) => d.endpoint)).toEqual(['https://push.example.com/phone'])
    })

    it('without VAPID keys nothing is sent and nothing fails', async () => {
      const sender = vi.fn()
      setPushSender(sender)
      fakeTelegram()
      await newSpend()
      await settlePushes()
      expect(sender).not.toHaveBeenCalled()
    })
  })
})
