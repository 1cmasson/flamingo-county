import type { Payload } from 'payload'

import { decide, type ApprovalKind } from './approvals'
import { buildBrief } from './brief'
import { chatConfigured, chatReply } from './chat'
import { requestReview } from './growth'
import { parseEmailCallback } from './emailApprovals'
import { parseDraftCallback } from './hq'
import { answerCallback, editMessage, esc, ownerChatId, resolveButtons, sendMessage } from './telegram'
import { hqStats, statsText } from './hqStats'
import { parsePublishCallback } from './publishRequests'
import { parseReviewCallback, runReviewFromButton } from './reviewReminder'
import { parseSpendCallback } from './spendApprovals'
import { leadFromText, leadsReport, parseLeadStatusCallback, sendToLead, setLeadStatus } from './whatsappLeads'
import { offerKeyboard, parseVoteBroadcastCallback, parseVoteResultCallback, resultKeyboard } from './voteWhatsapp'

/** The slice of a Telegram `Update` the bot reads. */
export type TelegramUpdate = {
  message?: {
    chat: { id: number; type?: string }
    from?: { id: number }
    text?: string
    /** The message it answers: a lead alert's `#L12` makes the text a WhatsApp reply. */
    reply_to_message?: { text?: string; caption?: string }
  }
  callback_query?: {
    id: string
    from: { id: number }
    data?: string
    message?: { chat: { id: number; type?: string }; message_id: number }
  }
}

export const HELP = [
  '<b>Flamingo HQ</b>',
  '/brief — the brief, right now',
  '/inbox — new events',
  '/seen — mark every new event seen',
  '/done &lt;id&gt; — mark one event done',
  '/tasks — open tasks',
  '/task &lt;text&gt; — file a task for Claude',
  '/review — ask Claude for a growth review (traffic, what worked, next moves)',
  '/stats — the last 7 days: votes, WhatsApp sign-ups, leads, coupons',
  '/leads — WhatsApp leads (La Capital…): who is waiting',
  '/wa &lt;id&gt; &lt;text&gt; — answer lead #L&lt;id&gt; on WhatsApp (or just reply to its alert)',
].join('\n')

/**
 * Only the owner, in the owner's own one-to-one chat with the bot. Everyone
 * else is ignored, not refused — no reply tells a stranger the bot is alive.
 *
 * Both the sender *and* the chat must be the owner. Checking the sender alone
 * would let the owner's `/brief` typed in a group, or a button tapped there,
 * be answered into that group. In a private chat Telegram makes the chat id
 * the user's id, so `chat.id === owner` pins it to that one conversation.
 */
export function isOwner(update: TelegramUpdate): boolean {
  const owner = ownerChatId()
  if (!owner) return false
  const from = update.message?.from?.id ?? update.callback_query?.from.id
  const chat = update.message?.chat ?? update.callback_query?.message?.chat
  return (
    from !== undefined &&
    String(from) === owner &&
    chat !== undefined &&
    String(chat.id) === owner &&
    (chat.type === undefined || chat.type === 'private')
  )
}

async function inbox(payload: Payload): Promise<string> {
  const { docs, totalDocs } = await payload.find({
    collection: 'hq-events',
    where: { and: [{ status: { equals: 'new' } }, { type: { not_equals: 'brief.sent' } }] },
    sort: '-createdAt',
    limit: 15,
    depth: 0,
    overrideAccess: true,
  })
  if (!docs.length) return 'Inbox zero. 🎉'
  const lines = docs.map((e) => `<code>#${e.id}</code> ${esc(e.summary)}`)
  if (totalDocs > docs.length) lines.push(`<i>…and ${totalDocs - docs.length} more</i>`)
  return [`<b>New (${totalDocs})</b>`, ...lines].join('\n')
}

async function tasks(payload: Payload): Promise<string> {
  const { docs } = await payload.find({
    collection: 'hq-tasks',
    where: { status: { not_equals: 'done' } },
    sort: 'dueAt',
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  if (!docs.length) return 'No open tasks.'
  return [
    '<b>Open tasks</b>',
    ...docs.map((t) => `<code>#${t.id}</code> ${esc(t.title)}${t.assignee === 'claude' ? ' 🤖' : ''}`),
  ].join('\n')
}

async function command(payload: Payload, text: string): Promise<string> {
  const [cmd, ...rest] = text.trim().split(/\s+/)
  const arg = rest.join(' ')
  // `/brief@FlamingoHQBot` in a group; the bare command in a DM.
  switch (cmd.split('@')[0].toLowerCase()) {
    case '/brief':
      // On demand, so not logged as `brief.sent`: asking for it at noon must
      // not shrink tomorrow morning's window.
      return buildBrief(payload)
    case '/inbox':
      return inbox(payload)
    case '/seen': {
      const res = await payload.update({
        collection: 'hq-events',
        where: { status: { equals: 'new' } },
        data: { status: 'seen' },
        overrideAccess: true,
      })
      return `Marked ${res.docs.length} event${res.docs.length === 1 ? '' : 's'} seen.`
    }
    case '/done': {
      const id = Number(arg.replace(/^#/, ''))
      if (!Number.isInteger(id) || id <= 0) return 'Usage: /done &lt;event id&gt;'
      const ok = await payload
        .update({ collection: 'hq-events', id, data: { status: 'done' }, overrideAccess: true })
        .then(() => true)
        .catch(() => false)
      return ok ? `Event #${id} done.` : `No event #${id}.`
    }
    case '/tasks':
      return tasks(payload)
    case '/task': {
      if (!arg) return 'Usage: /task &lt;what needs doing&gt;'
      const task = await payload.create({
        collection: 'hq-tasks',
        data: { title: arg.slice(0, 200), detail: arg.length > 200 ? arg : undefined, assignee: 'claude', status: 'open' },
        overrideAccess: true,
      })
      return `🤖 Filed task #${task.id} for Claude.`
    }
    case '/review':
      return requestReview(payload)
    case '/stats':
      return statsText(await hqStats(payload), true)
    case '/leads':
      return leadsReport(payload)
    case '/wa': {
      const m = /^#?L?(\d+)\s+([\s\S]+)$/i.exec(text.trim().replace(/^\S+\s*/, ''))
      if (!m) return 'Usage: /wa &lt;lead id&gt; &lt;text&gt;'
      return sendToLead(payload, Number(m[1]), m[2].trim())
    }
    default:
      return HELP
  }
}

/**
 * Handle one webhook update. Returns nothing — every answer goes out as its
 * own Bot API call, so the webhook can always reply 200 and Telegram never
 * retries an update that was handled.
 */
export async function handleUpdate(payload: Payload, update: TelegramUpdate): Promise<void> {
  if (!isOwner(update)) return

  const cb = update.callback_query
  if (cb) {
    // Every approval below goes through `decide` (lib/approvals.ts), the same
    // call the HQ inbox makes, so a tap here and one there can't both act.
    const tg = (kind: ApprovalKind, id: number, yes: boolean) =>
      decide(payload, { kind, id, action: yes ? 'approve' : 'reject', channel: 'telegram' })

    const spend = parseSpendCallback(cb.data)
    if (spend && cb.message) {
      await answerCallback(cb.id, spend.action === 'approve' ? 'Approving…' : 'Declining…')
      const outcome = await tg('spend', spend.id, spend.action === 'approve')
      await resolveButtons(cb.message.chat.id, cb.message.message_id, outcome.text)
      return
    }

    const email = parseEmailCallback(cb.data)
    if (email && cb.message) {
      await answerCallback(cb.id, email.action === 'send' ? 'Sending…' : 'OK, not sending…')
      const outcome = await tg('email', email.id, email.action === 'send')
      await resolveButtons(cb.message.chat.id, cb.message.message_id, outcome.text)
      return
    }

    // The Monday reminder's ▶️ Run the review: the same task as /review.
    if (parseReviewCallback(cb.data) && cb.message) {
      await answerCallback(cb.id, 'Asking Claude…')
      const outcome = await runReviewFromButton(payload)
      // null: an earlier tap is still filing it, and will edit the message itself.
      if (outcome) await editMessage(cb.message.chat.id, cb.message.message_id, outcome)
      return
    }

    // A lead's status (📞 called, ✅ came, ❌ no-show, 🚫 closed): the buttons stay for the next change.
    const leadStatus = parseLeadStatusCallback(cb.data)
    if (leadStatus && cb.message) {
      const outcome = await setLeadStatus(payload, leadStatus.id, leadStatus.status)
      await answerCallback(cb.id, outcome.replace(/<[^>]+>/g, '').slice(0, 190))
      await sendMessage(outcome, { chatId: cb.message.chat.id })
      return
    }

    // "The vote is open" to the WhatsApp subscribers: 📣 Send or Skip.
    const vote = parseVoteBroadcastCallback(cb.data)
    if (vote && cb.message) {
      await answerCallback(cb.id, vote.action === 'send' ? 'Enviando…' : 'OK, no se envía')
      const outcome = await tg('vote', vote.pollId, vote.action === 'send')
      await resolveButtons(cb.message.chat.id, cb.message.message_id, outcome.text)
      if (outcome.retry)
        await sendMessage('Reintentar los que fallaron:', { chatId: cb.message.chat.id, keyboard: offerKeyboard(vote.pollId, outcome.retry) })
      return
    }

    // The vote's winner to its WhatsApp subscribers: 📣 Send.
    const resultPoll = parseVoteResultCallback(cb.data)
    if (resultPoll && cb.message) {
      await answerCallback(cb.id, 'Enviando…')
      const outcome = await tg('vote-result', resultPoll, true)
      await sendMessage(outcome.text, { chatId: cb.message.chat.id })
      if (outcome.retry)
        await sendMessage('Reintentar los que fallaron:', { chatId: cb.message.chat.id, keyboard: resultKeyboard(resultPoll, outcome.retry) })
      return
    }

    const publish = parsePublishCallback(cb.data)
    if (publish && cb.message) {
      await answerCallback(cb.id, publish.action === 'publish' ? 'Publishing…' : 'Rejecting…')
      const outcome = await tg('publish', publish.id, publish.action === 'publish')
      await resolveButtons(cb.message.chat.id, cb.message.message_id, outcome.text)
      return
    }

    const parsed = parseDraftCallback(cb.data)
    if (!parsed || !cb.message) {
      await answerCallback(cb.id)
      return
    }
    // Answer first: Telegram shows a spinner on the button until it hears back,
    // and a Postiz upload can take a while.
    await answerCallback(cb.id, parsed.action === 'approve' ? 'Scheduling…' : 'Rejecting…')
    const outcome = await tg('social', parsed.id, parsed.action === 'approve')
    await resolveButtons(cb.message.chat.id, cb.message.message_id, outcome.text)
    return
  }

  const text = update.message?.text
  if (!text || !update.message) return
  // A reply to a lead alert is the owner answering that person: it goes to
  // them on WhatsApp as written.
  const replyTo = update.message.reply_to_message
  const leadId = !text.startsWith('/') ? leadFromText(replyTo?.text ?? replyTo?.caption) : null
  if (leadId) {
    await sendMessage(await sendToLead(payload, leadId, text))
    return
  }
  // Plain text goes to the chat model when one is configured (lib/chat.ts),
  // and gets the help otherwise. Only ever reached by the owner: see isOwner.
  const reply = text.startsWith('/')
    ? await command(payload, text)
    : chatConfigured()
      ? await chatReply(payload, text)
      : HELP
  // To the owner's chat by id, never to wherever the update came from.
  await sendMessage(reply)
}
