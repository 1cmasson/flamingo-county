'use client'

import { useState } from 'react'

import type { InboxCard } from '../../lib/approvalsInbox'

const base = 'hq-inbox'

type Outcome = { decided: boolean; text: string; error?: boolean }

/**
 * The cards' buttons. Each tap posts the card's own hash, so the server acts
 * only on the version shown here (lib/approvals.ts), and the page's CSRF
 * token, so only this page can post it (lib/hqOwner.ts).
 */
export function HqInboxCards({ cards, csrf, canDecide }: { cards: InboxCard[]; csrf: string; canDecide: boolean }) {
  return (
    <ul className={`${base}__cards`}>
      {cards.map((c) => (
        <Card canDecide={canDecide} card={c} csrf={csrf} key={`${c.kind}:${c.id}`} />
      ))}
    </ul>
  )
}

function Card({ card, csrf, canDecide }: { card: InboxCard; csrf: string; canDecide: boolean }) {
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  async function act(action: 'approve' | 'reject') {
    if (busy || outcome?.decided) return
    setBusy(action)
    try {
      const res = await fetch('/api/hq/inbox/decide', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-hq-csrf': csrf },
        body: JSON.stringify({ kind: card.kind, id: card.id, action, hash: card.hash }),
      })
      const json = (await res.json().catch(() => ({}))) as { decided?: boolean; text?: string; error?: string }
      setOutcome(
        res.ok
          ? { decided: Boolean(json.decided), text: json.text ?? '' }
          : { decided: false, text: json.error ?? `Error ${res.status}`, error: true },
      )
    } catch {
      setOutcome({ decided: false, text: 'No connection. Nothing was changed; try again.', error: true })
    } finally {
      setBusy(null)
    }
  }

  const done = outcome?.decided
  const disabled = !canDecide || card.expired || Boolean(busy) || Boolean(done)

  return (
    <li className={`${base}__card${done ? ` ${base}__card--done` : ''}`}>
      <div className={`${base}__card-head`}>
        <span className={`${base}__kind ${base}__kind--${card.kind}`}>{card.kindLabel}</span>
        <span className={`${base}__meta`}>
          #{card.id} · {card.asked}
          {card.telegram ? ' · also in Telegram' : ''}
        </span>
      </div>
      <h2 className={`${base}__title`}>{card.title}</h2>
      {card.warnings.map((w) => (
        <p className={`${base}__warn`} key={w}>
          {w}
        </p>
      ))}
      <Body card={card} />
      {card.expires && (
        <p className={`${base}__meta`}>
          {card.expired ? 'Expired ' : 'Expires '}
          {card.expires}
        </p>
      )}

      {outcome && (
        <p className={`${base}__outcome${outcome.error ? ` ${base}__outcome--error` : ''}`} role="status">
          {outcome.text}
        </p>
      )}

      {!done && (
        <div className={`${base}__actions`}>
          <button
            className={`${base}__btn ${base}__btn--yes`}
            disabled={disabled}
            onClick={() => act('approve')}
            type="button"
          >
            {busy === 'approve' ? 'Working…' : card.labels[0]}
          </button>
          <button
            className={`${base}__btn ${base}__btn--no`}
            disabled={disabled}
            onClick={() => act('reject')}
            type="button"
          >
            {busy === 'reject' ? 'Working…' : card.labels[1]}
          </button>
        </div>
      )}
    </li>
  )
}

function Body({ card }: { card: InboxCard }) {
  switch (card.kind) {
    case 'social': {
      const s = card.social!
      return (
        <>
          <p className={`${base}__meta`}>
            {s.platforms.join(' · ') || 'no platform'} — <b>{s.when}</b>
            {s.format === 'story' ? ' · Instagram story' : ''}
            {s.trial ? ` · trial reel (${s.trial})` : ''}
            {s.language ? ` · ${s.language.toUpperCase()}` : ''}
          </p>
          {s.media.length > 0 && (
            <div className={`${base}__media`}>
              {s.media.map((m, i) =>
                m.video ? (
                  <video
                    className={`${base}__video`}
                    controls
                    key={m.url}
                    playsInline
                    preload="metadata"
                    // #t=0.1: iPhone Safari shows the first frame instead of a black box.
                    src={`${m.url}#t=0.1`}
                  />
                ) : (
                  // Staff-only file: the browser sends the admin's cookie.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={i === 0 ? 'Cover' : `File ${i + 1}`} className={`${base}__img`} key={m.url} loading="lazy" src={m.url} />
                ),
              )}
            </div>
          )}
          <p className={`${base}__text`}>{s.caption}</p>
        </>
      )
    }
    case 'publish': {
      const p = card.publish!
      return (
        <>
          {p.reason && <p className={`${base}__why`}>{p.reason}</p>}
          <ul className={`${base}__diff`}>
            {p.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <p>
            <a className={`${base}__link`} href={p.adminUrl}>
              Open the draft
            </a>
          </p>
        </>
      )
    }
    case 'spend': {
      const s = card.spend!
      return (
        <>
          {s.cost && (
            <p>
              Cost: <b>{s.cost}</b>
            </p>
          )}
          <pre className={`${base}__code`}>{s.command}</pre>
          <p className={`${base}__meta`}>Runs once, only this exact command.</p>
        </>
      )
    }
    case 'email': {
      const e = card.email!
      return (
        <>
          {e.why && <p className={`${base}__why`}>{e.why}</p>}
          <dl className={`${base}__headers`}>
            <dt>From</dt>
            <dd>{e.from}</dd>
            <dt>To</dt>
            <dd>
              <b>{e.to}</b>
            </dd>
            {e.cc && (
              <>
                <dt>Cc</dt>
                <dd>{e.cc}</dd>
              </>
            )}
            <dt>Subject</dt>
            <dd>
              <b>{e.subject}</b>
            </dd>
          </dl>
          {e.reply && <p className={`${base}__meta`}>A reply in the same thread.</p>}
          {e.attachments.length > 0 && (
            <p className={`${base}__meta`}>
              Attached:{' '}
              {e.attachments.map((a, i) => (
                <span key={a.url}>
                  {i > 0 && ', '}
                  <a className={`${base}__link`} href={a.url}>
                    {a.name}
                  </a>{' '}
                  ({a.size})
                </span>
              ))}
            </p>
          )}
          <p className={`${base}__text`}>{e.body}</p>
          <p className={`${base}__meta`}>+ the Flamingo County logo footer</p>
          {e.quote && (
            <details className={`${base}__quote`}>
              <summary>Quoted underneath</summary>
              <p className={`${base}__text`}>{e.quote}</p>
            </details>
          )}
        </>
      )
    }
    case 'vote': {
      const v = card.vote!
      return (
        <>
          <p className={`${base}__text`}>«{v.question}»</p>
          <p>
            WhatsApp subscribers who haven&apos;t had it: <b>{v.audience}</b> (ES {v.es} · EN {v.en}
            {v.tests ? ` · ${v.tests} test` : ''})
          </p>
          <p className={`${base}__meta`}>
            They get the Meta-approved notice with the vote link. Closes {v.closes}.{' '}
            <a className={`${base}__link`} href={v.link}>
              See the vote
            </a>
          </p>
        </>
      )
    }
    case 'vote-result': {
      const r = card.voteResult!
      return (
        <>
          <p>
            🏆 <b>{r.winner}</b>
          </p>
          <ul className={`${base}__diff`}>
            {r.counts.map((c) => (
              <li key={c.title}>
                {c.title}: {c.n} ({c.pct}%)
              </li>
            ))}
          </ul>
          <p>
            Goes to <b>{r.audience}</b> WhatsApp subscriber{r.audience === 1 ? '' : 's'} who took part.{' '}
            <a className={`${base}__link`} href={r.link}>
              Results
            </a>
          </p>
        </>
      )
    }
  }
}
