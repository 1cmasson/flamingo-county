import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, Link, SetStepNav } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { loadApprovals } from '../../lib/approvalsInbox'
import { miamiTime } from '../../lib/hq'
import { csrfToken, isOwnerUser, ownerEmail } from '../../lib/hqOwner'
import { vapidPublicKey } from '../../lib/hqPush'
import { HqInboxCards } from './HqInboxCards'
import { HqPushToggle } from './HqPushToggle'
import './hq-dashboard.scss'
import './hq-inbox.scss'

const base = 'hq-inbox'

/**
 * `/admin/hq/inbox`: everything waiting for the owner's tap, with Approve /
 * Reject on each card. Telegram keeps working beside it; whichever he taps
 * first wins, and the other one is told (lib/approvals.ts).
 *
 * Like the dashboard, Payload doesn't guard a custom view, so this checks the
 * admin session itself. Only the owner (`HQ_OWNER_EMAIL`) gets working
 * buttons; the decide endpoint checks that again on every tap.
 */
export async function HqInbox({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user, i18n } = req
  const adminRoute = payload.config.routes.admin
  const at = (path: string) => formatAdminURL({ adminRoute, path: path as `/${string}` })

  if (!user || !permissions?.canAccessAdmin) {
    const login = at(payload.config.admin.routes.login)
    redirect(`${login}?redirect=${encodeURIComponent(at('/hq/inbox'))}`)
  }

  const owner = isOwnerUser(user)
  const now = new Date()
  // Someone else logged in to the admin sees nothing of the inbox: emails and commands are the owner's.
  const cards = owner ? await loadApprovals(payload, now) : []
  const csrf = owner ? csrfToken({ id: user.id, email: String(user.email) }) : ''

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      viewType="hq"
      visibleEntities={{
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      }}
    >
      {/* React puts these in <head>: the Home Screen app iOS needs for alerts. */}
      <link href="/hq.webmanifest" rel="manifest" />
      <link href="/uploads/flamingo-city-favicon-180.png" rel="apple-touch-icon" />
      <meta content="yes" name="apple-mobile-web-app-capable" />
      <meta content="HQ" name="apple-mobile-web-app-title" />
      <SetStepNav nav={[{ label: 'HQ', url: at('/hq') }, { label: 'Inbox' }]} />
      <Gutter className={`hq-dash ${base}`}>
        <header className="hq-dash__head">
          <h1>
            Approvals
            {owner && cards.length > 0 && <span className="hq-dash__count">{cards.length}</span>}
          </h1>
          <p className="hq-dash__sub">
            Waiting for your tap. Telegram still works too: whichever you tap first counts. Times are Miami. As of{' '}
            {miamiTime(now)}. <Link href={at('/hq')} prefetch={false}>HQ dashboard</Link>
          </p>
        </header>

        {!owner ? (
          <p className={`${base}__warn`}>
            {ownerEmail()
              ? 'Only the owner can see and decide approvals here.'
              : 'HQ_OWNER_EMAIL is not set on the server, so the inbox is off. Telegram still works.'}
          </p>
        ) : (
          <>
            <HqPushToggle canDecide={owner} csrf={csrf} vapidKey={vapidPublicKey()} />
            {cards.length ? (
              <HqInboxCards canDecide={owner} cards={cards} csrf={csrf} />
            ) : (
              <p className="hq-dash__empty">Nothing is waiting. 🎉</p>
            )}
          </>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
