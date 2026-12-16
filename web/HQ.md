# Flamingo HQ — the ops layer

A private layer on the same Payload app and database as the site, for the owner
only. Phase 1 has three parts:

- **Intake pings.** A new listing request or newsletter signup is logged to
  `hq-events` and sent to Telegram. Before this they sat in the admin until
  someone looked.
- **Morning brief.** At 7:30 AM Miami time, Telegram gets a summary: today's
  calendar (when it's connected; see *The calendar*), what happened since the
  last brief, what is waiting (new requests, drafts to approve, listings needing
  owner confirmation), open tasks, and posts going out in the next 24 hours.
- **Evening wrap.** At 8 PM Miami time, Telegram gets the day's counterpart:
  what happened today, open tasks due by the end of tomorrow (overdue ones
  flagged), tomorrow's calendar, and the social and site drafts waiting on you.
- **Monday review reminder.** At 8 AM Miami time on Mondays, Telegram gets
  one short message with last week's follows, reels and best reel, and a
  **▶️ Run the review** button. The tap files the growth review task, the same
  as `/review`. Off with `HQ_REVIEW_REMINDER=off`. See *Growth review*.
- **Monday roundup (off).** The job that drafted one post a week for the
  week's events is switched off (`WEEKLY_ROUNDUP_AUTO`, 2026-10-11). The
  events post is now the `events-carousel` skill's. See *The Monday roundup*.
- **Event stories.** Publishing an event drafts one Instagram story for it:
  its Spanish card on a story frame, set for 9 AM on its day. See *Event
  stories*.
- **Social approvals.** A draft in `hq-social-drafts` is previewed in Telegram
  with its cover photo or video and **Approve / Reject** buttons. Approve
  uploads the files to Postiz and schedules the post on Facebook, Instagram or
  TikTok. Nothing is posted without that tap. If another draft (pending,
  approved or scheduled) goes out within 3 hours of it, the preview says so
  with a ⚠️ line naming that draft: auto-drafts keep that gap themselves, but
  a hand-made draft (from any agent) sets its own time. Instagram stories
  don't count either way: they never touch the grid.

Everything is in the admin under **HQ**. The code is in `src/lib/{hq,brief,telegram,telegramBot,chat,postiz}.ts`,
`src/lib/{calendar,wrap,weeklyRoundup,reviewReminder}.ts`, `src/lib/eventStory.tsx`, `src/collections/Hq*.ts`, `src/jobs/{morningBrief,eveningWrap,weeklyRoundup,reviewReminder}.ts`
and `src/app/api/telegram/route.ts`.

## Setting it up

1. **Create the bot.** In Telegram, message `@BotFather` and send `/newbot`. Its
   token is `TELEGRAM_BOT_TOKEN`. Use a *different* bot from the Claude Code
   Telegram channel, because two consumers of one token steal each other's
   updates.
2. **Find your chat id.** Message the new bot once, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and read `message.from.id`.
   That is `TELEGRAM_OWNER_CHAT_ID`. Do this *before* step 4, since `getUpdates`
   stops working once a webhook is set.
3. **Get a Postiz API key.** In Postiz, open Settings → Public API. It's the
   same workspace key the Postiz MCP connection uses, without the `Bearer `
   prefix. Postiz keeps one key per workspace, so creating a new one breaks the
   MCP until its setting is updated. The base URL is
   `https://postiz.flamingocounty.com/api/public/v1`. It must include `/api`:
   the bare `/public/v1` is the frontend and redirects to `/auth`.
4. **Set the Railway variables**, then deploy. The migration runs on boot:

   | Variable | Value |
   | --- | --- |
   | `TELEGRAM_BOT_TOKEN` | from BotFather |
   | `TELEGRAM_OWNER_CHAT_ID` | your numeric user id |
   | `TELEGRAM_WEBHOOK_SECRET` | a fresh random string, `[A-Za-z0-9_-]` only |
   | `POSTIZ_API_URL` | `https://postiz.flamingocounty.com/api/public/v1` |
   | `POSTIZ_API_KEY` | from Postiz |

5. **Point Telegram at the site.** Run this once. Use the bare domain, because
   `www` redirects and Telegram does not follow redirects:

   ```sh
   curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     -d url=https://flamingocounty.com/api/telegram \
     -d secret_token=$TELEGRAM_WEBHOOK_SECRET \
     -d 'allowed_updates=["message","callback_query"]'
   ```

6. Send the bot `/brief`. If the brief comes back, everything is connected.
   If nothing comes back, ask Telegram what happened:

   ```sh
   curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getWebhookInfo"
   ```

   `last_error_message` gives the reason, and a growing `pending_update_count`
   means updates aren't getting through. Cloudflare sits in front of the site:
   a 403 there means it is challenging Telegram's POSTs to `/api/telegram`,
   which needs a WAF skip rule for that path.
7. **Test the approval flow on a throwaway post.** Create a Facebook-only draft
   scheduled weeks out, approve it, confirm it appears in the Postiz calendar,
   then delete it there. The Postiz upload and post-creation formats come from
   the docs and have been tested only against a fake, so this first run is the
   real check.

Without the Telegram variables, nothing breaks. Events are still logged, the
webhook answers 503 and the brief and wrap jobs skip.

## The calendar

The brief's **Today** and the wrap's **Tomorrow** come from your Google
Calendar's *secret address in iCal format*. It's read-only and needs no OAuth.

1. In Google Calendar, open **Settings → your calendar → Integrate calendar**
   and copy **Secret address in iCal format** (it ends in `/basic.ics`).
2. Set it in Railway without it touching the terminal history or the chat:
   `railway variable set GOOGLE_CALENDAR_ICS_URL --stdin`, then paste it.

| Variable | Value |
| --- | --- |
| `GOOGLE_CALENDAR_ICS_URL` | the secret iCal address. Optional: unset, the calendar sections are left out and nothing is fetched |

**It's a secret.** Anyone holding the URL can read the whole calendar, so it is
never logged and never put in an error message; a failed read logs only the
reason (`timed out`, `HTTP 404`, `unreachable`, `unreadable`). If it leaks,
**Reset** it on the same Google settings page and set the new one.

How it reads:
- The file is fetched fresh for each brief and wrap (and each `/brief` or
  `hqBrief`), with an 8-second timeout. If the read fails, the brief still goes
  out, with one line saying the calendar is unavailable and why.
- Times are put on Miami's clock: an IANA `TZID` (what Google writes) through
  Intl, UTC as is, another zone through the file's own `VTIMEZONE`, and
  floating time as Miami time. Recurring events (`RRULE`, `EXDATE`, a moved or
  cancelled single occurrence) are expanded by
  [ical.js](https://github.com/kewisch/ical.js).
- A timed event is listed on the day it starts, so an 11:30 PM event stays on
  its own evening. One lasting a day or more also shows on its later days as
  "Until …". An all-day event shows on each of its days. Cancelled events are
  left out.
- Only titles and times are shown, not descriptions, guests or locations. Note
  that `hqBrief` hands the brief, Today included, to Claude over MCP.

## Telegram commands

| Command | Does |
| --- | --- |
| `/brief` | The brief, now. This doesn't move the next scheduled brief's window. |
| `/inbox` | New events, newest first. |
| `/seen` | Mark every new event seen. |
| `/done <id>` | Mark one event done. |
| `/tasks` | Open tasks. 🤖 marks the ones assigned to Claude. |
| `/task <text>` | File a task for Claude. Claude Code picks these up. |
| `/review` | Ask Claude for a growth review. It files one task (or points at the open one) and answers at once with the last 7 days of site visits. See *Growth review*. |

Anything that isn't a command gets the help, unless the chat model is set up
(next section).

Social drafts and site publish requests arrive as messages with buttons:
Approve / Reject and Publish / Reject. The Monday review reminder has one,
**▶️ Run the review**, which does what `/review` does.

Only `TELEGRAM_OWNER_CHAT_ID` gets answers. Anyone else is ignored without a
reply.

## The approvals inbox

`/admin/hq/inbox` (admin nav: **✅ Approvals inbox**) lists everything waiting
for the owner's tap, with the same buttons as Telegram: social drafts (video
or photo, caption, platforms, Miami time), site publish requests (the change
list and a link to the draft), paid steps (cost and the exact command), emails
(every word, with the To, Cc and Subject), the weekly vote's WhatsApp notice
and the vote winner's WhatsApp send. It lists by status, so a draft whose
Telegram preview never went out still shows; a request past its expiry
doesn't. Built for the iPhone.

**Telegram keeps working beside it.** Both channels call the same
`decide` (`src/lib/approvals.ts`), and every item moves out of `pending` in a
single conditional UPDATE (`src/lib/hqClaim.ts`), so a tap in Telegram and one
in the inbox can never both schedule, publish, send or run anything. When the
inbox decides, the item's Telegram message loses its buttons and gets a reply
saying it was done in HQ. WhatsApp sends also claim each number in one
statement before sending it, so nobody gets a notice twice.

**Bound to what he saw.** Each card carries a hash of exactly what it shows
(`draftFingerprint` for drafts, and the same idea for the others). The inbox
posts that hash; if the item changed since the page loaded, nothing happens
and the card says to reload.

**Owner only** (`src/lib/hqOwner.ts`). The decide endpoint
(`/api/hq/inbox/decide`) and the alerts endpoint (`/api/hq/push`) take only
the logged-in admin session from the cookie, and only for the account named in
`HQ_OWNER_EMAIL`. Any request with an `Authorization` header is refused, so
Claude's MCP key can never approve, and there is no MCP tool for it either.
CSRF: same `Origin`, `Sec-Fetch-Site: same-origin`, and a token the page
renders. Another admin user sees no cards.

**Phone alerts.** "Turn on alerts on this device" on the inbox subscribes the
browser (Web Push, `public/hq-sw.js`, saved in `hq-push-subscriptions`). A new
draft, publish request, paid step, email, vote notice or vote winner then
alerts every saved device, next to its Telegram message, never instead of it.
An alert says only what kind of item and its number; the detail is behind the
login. On iPhone, alerts only work from the Home Screen app (iOS 16.4+): open
the inbox in Safari, Share → Add to Home Screen, open it from there and tap
the button. **Send a test** checks a device.

| Variable | Value |
| --- | --- |
| `HQ_OWNER_EMAIL` | the owner's admin login email. Unset, the inbox is off (Telegram unaffected). |
| `VAPID_PUBLIC_KEY` | Web Push public key. Generate a pair once: `npx web-push generate-vapid-keys`. |
| `VAPID_PRIVATE_KEY` | its private key. Server only. |
| `VAPID_SUBJECT` | a contact for the push services, e.g. `mailto:hola@flamingocounty.com`. |

Without the three `VAPID_*`, no alert is sent and nothing fails; the inbox
works without them. Changing the keys means turning alerts on again on each
device.

## Chatting with the bot

With `OPENROUTER_API_KEY` and `HQ_CHAT_MODEL` set, a plain message to the bot
(not a `/command`) is answered by a model on OpenRouter: "¿cómo van los posts
esta semana?", "anything waiting on me?". It replies briefly, in the language
you wrote in. The code is `src/lib/chat.ts`.

| Variable | Value |
| --- | --- |
| `OPENROUTER_API_KEY` | an OpenRouter key. Set a **credit limit** on the key in OpenRouter: that is the monthly spend cap. |
| `HQ_CHAT_MODEL` | an OpenRouter model id, e.g. `vendor/model-name` |
| `HQ_CHAT_DAILY_LIMIT` | optional, model calls per 24 hours. Default 50. Past it, the bot says so and commands still work. |
| `HQ_CHAT_MAX_TOKENS` | optional, the cap on each reply. Default 500. |

Leave either of the first two unset and the bot behaves as before: plain text
gets the help. **Owner to do:** pick the model and the budget (task H5), and
rotate the OpenRouter key that was pasted in a transcript before setting it
here (task H3).

**What the model sees: summaries only.** The brief as plain text, open task
titles, the last 15 event summaries and a compact 7-day social report (post
times, kinds, stats, clicks). Nothing else is read for it, so it never gets a
listing request's phone, email or owner, subscribers, members, or any event's
raw `data`. As a backstop, every message sent, including yours and the stored
history, has anything shaped like an email or phone number replaced with
`[email]` / `[phone]`. A bare 7+ digit number is redacted too; counts in the
summary are written with commas so they survive.

**It can only read.** The model gets no tools. Ask it to do something
("publica el evento", "email the venue") and it answers with a task line
instead; HQ files an `hq-tasks` row assigned to Claude, the same as `/task`,
and tells you its number. Nothing else is created or changed.

**Short memory.** The last 8 turns from the past 12 hours are sent back with
each message, so follow-ups work. Turns live in `hq-chat-turns` (admin → HQ),
stored redacted, and are deleted after two days. That collection isn't
exposed over MCP.

The owner-only rule is unchanged: anyone else, or you in a group, gets no
reply and costs no call. If the model fails or times out (25 s), you get a
one-line reason, and the call still counts toward the daily limit.

## Measuring the posts

Five sources, and the 72-hour reel review built from them, all saved in the
database so the history outlives Postiz, which fetches stats live and keeps
none:

- **Post checkpoints.** The hourly `socialStats` job (at :45) saves each
  published post's Postiz stats 24 hours, 3 days and 7 days after it went out,
  to `hq-social-stats`. Measuring every post at the same ages is what makes them
  comparable. Postiz answers `[]` until a post is live and matched, so an empty
  reply is retried hourly for 48 hours, then skipped. A gap is never stored as
  zeros. Before that, each run reads every scheduled post's time back from
  Postiz: a post dragged to another day in the Postiz calendar is followed
  (`publishAt` and `scheduledFor` move with it), so it is measured from when it
  really went out and the brief lists it on the right day. Postiz's public API
  cannot move a post, so moving one is done in Postiz, not here.
- **Reel telemetry (Meta Graph API).** Off until `META_GRAPH_TOKEN` is set in
  Railway (a never-expiring System User token, assigned only to the Flamingo
  County Page and @flamingo.county). The `reelStats` job runs every 15 minutes
  and saves every reel on the account — including ones scheduled straight in
  Postiz — at 1h, 3h, 24h, 3d and 7d, as `kind: 'reel'`, `source: 'graph'`
  rows with the reel's real age (`ageMinutes`), watch time, skip rate and, for
  Facebook, the retention curve. The 1h and 3h readings have windows of their
  own (60–120 and 180–300 minutes); after that they are skipped, never taken
  late. The account is found from the token, and anything that is not that
  Page with that Instagram is refused. See `lib/metaGraph.ts` and
  `lib/reelStats.ts`; `hqSocialReport` adds them as `reels` and `otherReels`.
- **Account telemetry (Meta Graph API).** Same token. The hourly
  `graphTelemetry` job (at :20, `lib/graphTelemetry.ts`) saves:
  - each Miami day for Instagram and the Facebook Page (`kind: 'account'`,
    one row per platform and `day`): reach, views, interactions,
    `follows_and_unfollows` (KPI #1 is its FOLLOWER count summed over a week),
    and the follower total. A day is read at 6 AM the next morning and once
    more after 48 hours, since Meta's numbers lag;
  - who follows, weekly (`kind: 'audience'`): demographics by city, age,
    gender and country, the **Miami-Dade share** (followers in the county's
    34 cities and its unincorporated places ÷ all followers, a floor since
    Meta lists only its top 45 cities; `lib/miamiDade.ts`), and the hours
    followers are online, in Miami time;
  - comments on our reels of the last week (`hq-social-comments`, no
    usernames). This needs `instagram_manage_comments` on the token; without it
    one `graph.scope_missing` event says so and the rest goes on;
  - the market watchlist (`hq-market-accounts`, editable in the admin or over
    MCP): each account's last 25 public posts once a day through Business
    Discovery into `hq-market-posts`, with counts at first sight, ~24h and ~7d
    and an `outlierScore` against the account's own median at the same age.
    Captions and counts only, never pictures. Accounts the token manages
    besides ours (Club de la Amistad) are refused.

  `hqSocialReport` adds them as `graph` (follows per week, Miami-Dade share,
  best hours); `hqGrowthContext` adds the top market outliers.
- **The 72-hour reel review.** The hourly `reelScore` job (at :55) waits for a
  reel's 3d reading, then writes one post-mortem per story to
  `hq-reel-reviews` (`lib/reelScore.ts`). Internal only: it reads saved rows,
  posts nothing, sends no Telegram and adds nothing to the brief. Each review
  has, per language cut and platform, views, reach, average watch (seconds and
  % of length), skip rate, and shares, saves and likes per person reached;
  each beside the **median** of the account's previous reels of the same
  pillar at 3d (up to 20, last 90 days) as a ratio, with the baseline's size;
  the Spanish cut over the English one; and where Facebook viewers left (% at
  3 s, 15 s, half, and the steepest drop). The two cuts of a story are paired
  when they were drafted within 5 minutes of each other, go out within 2
  hours, share a pillar, are one `es` and one `en`, and neither has another
  candidate; anything else is reviewed alone. A cut is scored once every
  platform it was measured on has its 3d reading, or once the 3d window has
  closed (120 h), with what there is (`complete` unticked). No 3d reading, no
  review. An experiment whose `drafts` names one of the cuts gets the numbers
  appended to its `result`, once; its verdict is never set. The growth review
  reads them as `reelReviews`.
- **Account snapshots.** Once a day, in the 6 AM Miami hour before the brief,
  each account's last seven days are saved. The brief's **Socials** section
  reads the latest one.
- **Tracking links.** Bio links and post links go through `/go/...` and are
  counted in `hq-clicks`. Link previews and crawlers are not counted:

  | Link | Use it for |
  | --- | --- |
  | `flamingocounty.com/links?from=ig` | Instagram bio (the link page, see *The link page*) |
  | `flamingocounty.com/links?from=tt` | TikTok bio |
  | `flamingocounty.com/links?from=fb` | Facebook page's website link |
  | `flamingocounty.com/go/fb/<draft id>` | a link inside Facebook post #id |
  | `flamingocounty.com/go/qr?to=/es/events` | a flyer or QR code, landing on events |

  The visitor lands on `to` (the home page by default) tagged with
  `utm_source`, `utm_medium` and `utm_campaign`. `to` must be a path on the
  site, so the link can't be turned into an open redirect. The one exception
  is an https:// address that is a button on the published link page; any
  other address lands on the link page.

  A bio link opens the link page and counts nothing by itself; each button
  tapped there is one click, under the bio's platform (`instagram`,
  `tiktok`, `facebook`), or `bio` when the link had no `from`. The older
  `/go/ig` and `/go/tt` still work and land on the home page, counted the
  same way.

Each draft also has a **pillar** (spotlight, event, story, promo) and a
**language**, so results can be compared by the kind of post. The weekly
review that turns these numbers into lessons and next week's drafts needs
Claude to reach this data, which is the MCP step below.

Two things found against the live instance on 2026-10-01:
- Postiz's `percentageChange` is a placeholder. It was 5 on every Facebook and
  Instagram metric and 0 on every TikTok one, whatever the data. It is kept in
  `raw` and never shown. Change over time should come from our own daily
  snapshots.
- How the create-post reply names post ids isn't settled: the docs disagree.
  `postIdsFrom` reads every documented shape. When it finds none, the stats job
  looks the post up with `GET /posts` by channel and publish time, so the first
  real approval will show which path it takes.

## Claude over MCP

`/api/mcp` lets Claude Code (or any MCP client) work against HQ directly: read
the brief, work the task queue, write social drafts, and pull traffic and post
results for the growth review.

**Connect it.**
1. In the admin, open **MCP → API Keys** and create a key. Tick only what it
   should use. For Claude, tick:
   - **find, create and update** on HQ events, tasks and social drafts
   - **find, create and update** on events, weekly events, stories,
     spotlights and listings (drafts only; see *Drafts and publishing*)
   - **find** on HQ media, social stats and clicks, cities and categories
   - **find and update** on listing requests
   - **find and update** on the HQ playbook (the growth review's notes)
   - **find and update** on the link page (drafts only; see *The link page*).
     These start unticked on an existing key.
   - **find** on HQ visits, and **find, create and update** on HQ experiments
     (the growth review's ledger). These start unticked on an existing key.
   - **find** on media (the public site's photos, to reuse a venue photo
     already imported). It starts unticked on an existing key.
   - all the **tools** (a new tool, like `hqAddSiteMediaFromUrl`, starts
     ticked)
   Copy the key; it's shown once.
2. On the Mac, run:

   ```sh
   claude mcp add --transport http flamingo-hq https://flamingocounty.com/api/mcp \
     --header "Authorization: Bearer <key>"
   ```

**What it can and can't reach.** Two layers: the list in `payload.config.ts`
is what's possible at all, and a key's ticked boxes are what that key may
use. `users`, `members`, `subscribers` and the jobs are not in the list, so
no key can reach member data or visitor emails. The public `media` is there
for **find** only: it is public-read anyway. Delete is off everywhere.

There are two ways in to the public `media`: `hqAddSiteMediaFromUrl` (see
*Venue photos*), which takes licensed photos from three archives only, and
`hqStartSiteArtworkUpload` (see *Our own artwork*), which takes only artwork
we made, credited to us.

**Approval stays human.** Claude can create and edit drafts, but a draft's
`status` and HQ's bookkeeping fields refuse writes that arrive over MCP
(`humanOnly` in `src/fields/shared.ts`). The only path to Postiz is the Approve
tap in Telegram. The tool schemas still list those fields; they are silently
dropped, and their descriptions say so.

**What you approve is what gets posted.** Editing a pending draft, from Claude
or the admin, sends a fresh preview. Approve also compares the draft with a
fingerprint of the preview you tapped, so content changed after a preview is
never posted unseen: you get the current version to approve instead.

**HQ's own tools:**

| Tool | Does |
| --- | --- |
| `hqBrief` | The brief as plain text, without moving the scheduled one. |
| `hqSocialReport` | Every post in the last N days: pillar, language, time, furthest checkpoint per platform, clicks; plus account snapshots and bio clicks. Part of the growth review's input. |
| `hqGrowthContext` | The growth review's whole input in one call: 28 days of site traffic, what's live, what shipped, intake counts, the experiment ledger, open tasks, and everything `hqWeeklyReviewContext` returns. See *Growth review*. |
| `hqWeeklyReviewContext` | The social part of that: the 28-day report, the playbook, published events in the next 14 days, the newest published stories, and drafts still pending. |
| `hqRequestPublish` / `hqPublishStatus` | Ask you to publish a site draft (you tap Publish in Telegram), and check the answer. |
| `hqSendTelegram` | Sends one plain-text message to your Telegram chat, headed "Claude", when you ask Claude to hand something over. It goes only to you (no chat id parameter), is escaped, refused rather than trimmed when too long, has no buttons, and is limited to 10 per 10 minutes. |
| `hqAddDraftMediaFromUrl` | Downloads a public https JPEG, PNG or MP4 into HQ media for a draft. It refuses private and loopback hosts and doesn't follow redirects, so the server can't be pointed at itself. |
| `hqAddDraftMediaFromUpload` | Adds a JPEG, PNG or MP4 sent straight from the caller's computer (base64) into HQ media, for a finished video that is on no public link. Checked by its real bytes (a mislabelled file or a .mov is refused), up to 50 MB, a PNG is stored as JPEG, and sending the same file twice returns the stored one. The file goes over the authenticated MCP connection only; it is never put on a public address. Nothing is posted. |
| `hqAddSiteMediaFromUrl` | Imports a licensed venue photo into the public site's media, with its credit, licence and source, for an event's `image`. See *Venue photos*. |
| `hqStartSiteArtworkUpload` | Starts adding artwork Flamingo County made (a drawn cover, our own photo) to the public site's media, credited to us with what it was drawn from, within the 400 KB image budget. Returns a one-time upload link the file is PUT to with curl. See *Our own artwork*. |
| `hqSiteArtworkUploadChunk` / `hqFinishSiteArtworkUpload` | The pieces of an upload, for a client with no shell, and the upload's result. |
| `hqAddSiteArtworkFromUpload` | The same in one call, with the file as base64 in the call: for a small file only. |

### Venue photos

An event can show a real photo of its venue, if the photo's licence allows it.
The owner's rule: **public domain, or Creative Commons that allows commercial
reuse, always credited.** Never Google Maps or Street View, Yelp, news sites
or organizer flyers.

**How Claude adds one.**
1. Find the photo on Wikimedia Commons, Flickr or the Library of Congress, and
   read its licence on the description page.
2. Call `hqAddSiteMediaFromUrl` with:
   - the direct file URL
   - alt text in both languages
   - the credit (author)
   - the licence
   - the description page
   - optionally a focal point for the crop
3. Set the returned id as the event's `image`, in a draft.
4. Ask for the publish with `hqRequestPublish`.

Before importing, check `findMedia`: the photo may already be there.

**What the tool refuses:**
- **Hosts.** Only `upload.wikimedia.org`, `live.staticflickr.com`,
  `tile.loc.gov` and `loc.gov`, matched exactly.
- **Fetching.** Only https, with no redirects and no private addresses, the
  same as the draft-media tool.
- **Files.** Only JPEG or PNG, under 40 MB and at least 1000 px wide.
- **Licences.** Only public domain, CC0, CC BY and CC BY-SA, versions 2.0 to
  4.0. There is no NC or ND value, so neither can be stored. A licence URL that
  names a different licence is refused.
- **Credit and source.** A credit is required, and the source must be the
  photo's description page on Commons, Flickr or loc.gov.

**Where the photo goes.**
- The file lands in the public media library, so it has a URL from then on.
- It shows on a page only once an event that uses it is published, which is
  your Publish tap. Setting `image` over MCP is a draft edit like any other.
- Nothing is published around you. The drafts-only rule is about what the
  site shows, and an imported photo shows nowhere until you publish an event
  that uses it.

**The credit, wherever the photo appears.** For example, "Foto: Phillip Pessar
· CC BY 2.0 · recortada", with the name linked to the description page and the
licence to its deed. It appears:
- **Under the hero** on the event page.
- **On the events board and the seasonal guides,** under the card.
- **On the generated cards** (link preview, board, Instagram), printed on the
  photo. A card made from a CC BY-SA photo is a derivative, so its line adds
  "tarjeta CC BY-SA 4.0": the card is shared under the same licence.
- **In the auto-drafted social post,** as a last line: "📷 Foto: Phillip
  Pessar, CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/)".

The site crops every photo it shows, so "recortada" / "cropped" is always
there. CC 3.0 and 4.0 require saying a photo was changed.

### Our own artwork

A cover we drew (the Hialeah Park listing's, say) or a photo we took goes into
the public media library through an upload link. The archive tool above can't
take it, since it only downloads licensed photos from three hosts.

**How Claude adds one.**
1. Call `hqStartSiteArtworkUpload` with the picture's details (no file):
   - `filename` and `mimeType` (`image/jpeg` or `image/png`)
   - `origin`: `own-illustration` (we drew it) or `own-photo` (we took it)
   - alt text in both languages
   - `basedOnEs` / `basedOnEn`: what it was drawn from, as the credit should
     say it, e.g. "basada en fotos del Historic American Buildings Survey
     (dominio público)". Use "original" for a drawing made from nothing.
   - optionally a focal point for the crop

   It checks them and returns `uploadId`, a one-time `uploadUrl`
   (`https://flamingocounty.com/api/hq/artwork-upload/<token>`) and the exact
   command to send the file.
2. Send the file from the shell:

   ```sh
   curl -sS -X PUT --data-binary @hialeah-park-clubhouse.jpg \
     -H 'Content-Type: image/jpeg' '<uploadUrl>'
   ```

   The answer is `{id, filename, width, height, filesize}`.
   `hqFinishSiteArtworkUpload(uploadId)` reads the same result over MCP.
3. Set the id on the draft: a listing's `gallery`, a story's cover or an
   event's `image`.
4. Ask for the publish with `hqRequestPublish`.

**Why a link and not the file in the call.** `hqAddSiteArtworkFromUpload`
takes the file as base64 inside the tool call, and a model has to write that
argument out character by character. A 72 KB drawing is about 96,000
characters, and one wrong character corrupts the picture, so in practice it
only works for a tiny file. It is still there for one, but the link is the way.

**The link.** A random 32-byte token in the path is the only credential, so
the PUT needs no API key. It works once, for 15 minutes, and only its sha256 is
stored (`hq-artwork-uploads`, hidden in the admin), so the table can't be
turned back into working links. Neither the route nor anything else logs it.
The route refuses cheaply and in order: a rate limit (20 tries per address and
100 overall in 10 minutes), the token's shape, one indexed lookup, and only
then reads the body, cut off past 25 MB as it streams in.

| Answer | Means |
| --- | --- |
| 201 | Stored. The body is the media record's id and size. |
| 400 | Empty body. |
| 404 | No such link. |
| 410 | The link was used, or expired. Start a new one. |
| 413 | Over 25 MB. |
| 415 | Not a JPEG or PNG, or not the type the link was started for. The link isn't spent: send the right file. |
| 422 | The picture failed a check (too small, over budget even at 1920 px). The link is spent: fix the file and start again. |
| 429 | Too many tries. Wait a few minutes. |

**Cloudflare.** Checked on 2026-10-07: a plain curl PUT to `/api/hq/...`
reaches the site (Next answered 404 for an unknown path, with no Cloudflare
challenge), so no WAF rule is needed. Use curl: a script's default user agent
(Python's `urllib`, for one) can be refused by Cloudflare with a 403 before
it reaches the site.

**No shell?** Send the file over MCP in pieces instead. Base64 it, cut the
base64 into pieces of at most 20,000 characters (on a multiple of 4), and send
each with `hqSiteArtworkUploadChunk`: `uploadId`, `index` from 0, `total`, the
piece, and the sha256 of that piece's decoded bytes. A piece that doesn't
match its sha256 is refused, and only that piece needs resending. Then
`hqFinishSiteArtworkUpload` puts them together, checks the whole file against
its `sha256` when given, and stores it. Pieces are kept server-side, never on
a public address, up to 2 MB in all; anything bigger goes by the link.

Rows are removed a day after they expire, whenever a new link is issued.

**What every way in refuses or decides for you:**
- **Whose it is.** Only `own-illustration` or `own-photo`. The credit is
  always "Flamingo County" and is not a parameter, so a third party's picture
  can't be passed off as ours. An archive photo goes through
  `hqAddSiteMediaFromUrl`, with its licence.
- **Where it came from.** `basedOn` is required in both languages, so an
  illustration drawn from someone else's photos still credits them.
- **Files.** JPEG or PNG by their real bytes, at least 1000 px wide, up to
  25 MB sent. It's re-encoded with no metadata, at most 2560 px, stepped down
  in quality until it fits the site's **400 KB image budget**, then stored as
  WebP like every upload. The stored file is checked against the budget too.
  If it can't fit even at 1920 px, it's refused, not crushed.

**The credit** reads "Ilustración: Flamingo County · basada en fotos del
Historic American Buildings Survey (dominio público)" (or "Foto: Flamingo
County" for our own photo), wherever the photo credit appears: under an event
hero, on the board and the cards, and on the auto-drafted social post's last
line. The media record keeps `origin` and the localized `basedOn`.

## Fan-vote winner

When a weekly story vote closes (Tuesday at noon), the `pollWinner` job
(`src/jobs/pollWinner.ts`, `src/lib/pollWinnerNotice.ts`) tells you who won.
It runs hourly at :05, so a noon close arrives at 12:05:

> 🗳️ **Vote closed: You pick Wednesday's story**
> 🏆 **The Banana Wars**: 3 of 4 votes (75%)
> Posts Wednesday, Nov 25.
>
> • The man on the Hialeah sign: 1 (25%) · …

- **The winner** is the site's own (`pollWinner` in `lib/storyPolls.ts`):
  site votes plus counted comments, with a tie going to the option listed
  first. The message only announces it. Nothing is drafted or posted.
- **A task for Claude** is filed with it: "Build the fan-vote winner: …". The
  next session builds that Wednesday's episode, shows you the cut, and opens
  the next vote.
- **Once per poll.** An `hq-events` row, `poll.closed`, with the poll id as
  `refId`, is logged before the send. Later runs find it and stop. A failed
  send removes the row, so the next hour tries again. Polls that closed more
  than 3 days ago are skipped, so a deploy never announces old votes. The row
  is bookkeeping and stays out of the brief and the wrap.
- **Off** with `HQ_POLL_WINNER=off`.

## Growth review

The goal is traffic: more people from Miami-Dade reading the site. The growth
review is how HQ learns what brings them. It runs **only when you ask**. A
Monday message reminds you to ask, but nothing runs the review on a schedule.

1. **You ask.** Send `/review` to the bot, or tap **▶️ Run the review** on the
   Monday reminder (below). Either one files one `hq-tasks` row,
   "Growth review (asked <date>)", for Claude. `/review` also answers at once
   with the last 7 days of visits. Asking again while that task is open
   points at it instead of filing a second one.
2. **Claude runs it** in the next Claude session on Flamingo County. The MCP
   server's instructions and `HQ-HANDOFF.md` both say to do that task first.
   It follows [`hq/growth-review.md`](hq/growth-review.md):
   - read `hqGrowthContext`
   - judge the experiments that are due
   - rewrite the playbook
   - pick at most three next moves, each as an experiment with the number that
     decides it, and a task for whoever does it
   - optionally draft social posts for your Approve tap
3. **You get one Telegram message**, headed "Claude · Growth review".

**The experiment ledger** (**HQ → Hq Experiments**, `hq-experiments`) is what
makes it self-improving. Each experiment has six parts:
- a hypothesis
- the one metric that decides it
- the baseline
- what would count as working
- a check date
- the result and a verdict: worked, no effect, worse, or inconclusive

Only judged experiments feed the playbook (**HQ → Growth playbook**,
`hq-playbook`). So over time the playbook becomes what actually worked here,
with numbers, rather than opinions. Change how the review works by editing
`hq/growth-review.md`.

It never approves, publishes or schedules anything. Drafts still need your tap.

**Replaced:** this used to be a weekly cloud routine (W4). On 2026-10-01 the
owner chose to ask with `/review` instead of a schedule. `hqWeeklyReviewContext`
and the playbook stayed; the routine, and the dedicated key it needed, were
never created.

### The Monday reminder

Every Monday at 8 AM Miami time (after the 7:30 brief), the `reviewReminder`
job (`src/jobs/reviewReminder.ts`, `src/lib/reviewReminder.ts`) sends you one
message with one button:

> 📈 **Weekly growth review is ready to run.**
> Last 7 days: +14 followers (instagram +12, facebook +2) · 5 reels posted ·
> best reel: "Nine to nothing…" on instagram, 2.1 shares per 100 reached.
>
> [▶️ Run the review]

- **The numbers** come from what HQ already saved, and each one is left out
  when there is nothing behind it. With no data, it is just the first line.
  - *Followers:* each account's follower count in its newest daily snapshot,
    minus the oldest in the last 7½ days (Postiz channel rows). It needs two
    snapshots.
  - *Reels posted:* Graph reel rows (`META_GRAPH_TOKEN`) published in the last
    7 days, counted on Instagram (or Facebook, when Instagram has none). The
    twins aren't added together.
  - *Best reel:* the highest shares per person reached, each reel read at its
    latest checkpoint. Only reels with a 24-hour reading or later are ranked:
    one under a day old is counted in the reels posted, but a great first hour
    on a reach of 20 can't make it the best.
  No model is called and nothing is posted.
- **The button** files the growth review task, using the same function as
  `/review`. The message then reads "Review requested ✅ — Claude will run it
  at the next session." If a review task is already open, the message says so
  and names it, and no second task is filed. A double tap files one task.
  Only your own chat's tap counts, as with every HQ button.
- **Once a week.** The job runs hourly and sends from 8 AM on Monday. A run
  missed during a deploy is made up the next hour. Before sending, it logs an
  `hq-events` row, `review.reminded`, with that Monday's date as `refId`. Any
  later run, retry or restart that week finds the row and stops. A failed send
  removes the row, so the next hour tries again. The row is bookkeeping, so it
  is marked seen and kept out of the brief and the wrap.
- **To turn it off**, set `HQ_REVIEW_REMINDER=off` in Railway and redeploy.
  Unset, or anything else, means on. `/review` works either way.

| Variable | Value |
| --- | --- |
| `HQ_REVIEW_REMINDER` | optional. `off` stops the Monday reminder. Default on. |

### The site's visit counter

**What it does.** Every public page sends one beacon to `/api/view`
(`components/Pageview.tsx`). That becomes an `hq-visits` row
(`lib/visits.ts`): the path, whether it was the first page of a visit, and for
that first page where it came from:
- a known source: `google`, `facebook`, `chatgpt`…
- a referring site's hostname, which marks a backlink
- a `utm_source` tag, which the `/go/` links set
- or `direct`

It also keeps a mobile/desktop flag and Cloudflare's country.

**No cookie, storage, IP, user agent or visitor id.** Two views can't be tied
to one person.

**Not counted:**
- crawlers and link previews (`isBot`)
- Lighthouse and other audit tools
- headless browsers (`navigator.webdriver`)
- cross-site posts
- **anyone signed in to the admin**: log in once on your phone and your own
  visits stop counting

**Where to see it.** The brief has a **Site** section with the last 7 days, and
`hqGrowthContext` has the full 28-day report.

**City and region.** These need Cloudflare to send its location headers: Rules →
Transform Rules → Managed Transforms → **Add visitor location headers**, which
is free. Until then, place is country only, and "how much of it is Miami-Dade"
can't be answered. Turning it on is an owner task.

**Searches aren't here.** Search queries, impressions and Google's own click
counts are in Search Console. Task G2 brings them into HQ, once the owner grants
read-only access (H7).

## Drafts and publishing

**The rule: drafts are free, going live needs you.** It's the same for the site
and for social posts.

| | Claude does freely | Needs your tap in Telegram |
| --- | --- | --- |
| Social posts | write and edit drafts | **Approve** schedules it in Postiz |
| Site content (events, weekly events, stories, spotlights, listings, the link page) | create and edit drafts | **Publish** makes it live |

**How site drafts work.** These five collections have Payload drafts:
- Saving a draft never touches the live page. The public site shows only
  published versions.
- Every query in `lib/data.ts` filters to `published`, and anyone not logged in
  reads published documents only, including through REST and GraphQL with
  `?draft=true`.
- In the admin you get **Save draft** and **Publish** buttons, and you can
  publish anything yourself as before.

**What Claude can and can't do.** Over MCP, Claude can create and update these
documents, but only as drafts. `mcpDraftsOnly` refuses any MCP write without
`draft: true`, and pins the status to `draft` even when the data says
`published` (Payload would otherwise treat that as a publish).

**Publishing a draft:**
1. Claude calls `hqRequestPublish`.
2. Telegram shows what changes against the live page, field by field and per
   language, with a link to the draft in the admin. ⚠️ lines flag a `slug`
   change (breaks live links) and a listing's `publicationStatus` change.
3. **Publish** publishes exactly that draft in both languages. If the draft was
   edited after the preview, nothing is published and the current version is
   sent instead. A newer request replaces an older one. Requests expire after
   3 days.

`hq-publish-requests` isn't exposed over MCP, so no client can approve its own
request. The tap is your Telegram account behind the webhook's secret.

**The seed won't publish around you.** A seeded update builds on the newest
version, which could be an unapproved draft, so the seed skips any document
with a pending draft and says so.

**A published story gets a social draft. An event gets an Instagram story.** When a story
goes from draft to published (your Publish tap, or Publish in the admin),
`src/lib/autoDraft.ts` writes one pending `hq-social-drafts` entry, and its
preview arrives in Telegram for Approve / Reject like any other draft.

Events used to get one too, and a busy week meant a post per event every
day. Now the week's events go out together in a carousel (*The Monday
roundup*), and publishing an event drafts no feed post. It drafts one
Instagram story instead, whenever the event is published, before or after its
week's carousel: see *Event stories*. The event post path is still in
`autoDraft.ts`, switched off by `EVENT_AUTO_DRAFTS`; setting it to `true`
brings back the post per event exactly as described below, in place of the
story.

What a page's own draft holds:
- **Caption.** Spanish, then English, made only from the page's own fields:
  title, date, time, venue, who gets in and the note for an event; title and
  standfirst for a story. A field that names a price is left out, and a
  missing translation is left out rather than repeating the English. It ends
  with a `/go/fb/<draft id>` link to the Spanish page.
- **Photo.** An event gets its generated card (`src/lib/eventCard.tsx`, the
  1080×1350 "social" size, in Spanish). It has the event's photo framed on it,
  with the credit printed, or the mascot when there is no photo. A story's
  cover photo is re-encoded as a JPEG. Either way the picture goes into HQ
  media for Facebook and Instagram. A story with no cover gets no draft
  at all, because Facebook posts are never text only (see *Facebook rule*). A credited photo adds a last line to the caption (see *Venue photos*).
  An event with no photo has a poster that stands on a drawn scene
  (`src/lib/eventSetting.ts`). The event's **Setting** field (sidebar) picks
  one, or "None" for the flat city-colour poster. Left empty, the venue's name
  picks it (biblioteca/library, city hall, museo/arts/teatro,
  iglesia/church, salón de fiestas/ballroom, bar/lounge, restaurante/café,
  parque/park, calle/street), then a listing's category (restaurants, bars),
  then the city: Main Street plaza for Miami Lakes, the city gateway for
  Hialeah, a Calle Ocho street for Little Havana. Hialeah Park (the racetrack)
  is not a park. The scenes are generic places, never a real business; the
  three real public places have blank signs and no artwork. Locked in the
  brand kit, bundled under `src/assets/og/settings/`. The wide sizes are
  always flat.
- **Time.** The next 11:30 or 19:00 Miami slot at least 30 minutes away,
  skipping any slot within 3 hours of another pending, approved or scheduled
  draft. An event more than 3 days out is posted in its last 72 hours: the
  first free slot from then to the start, or if those are all taken, the
  nearest free one before (up to two weeks). So a class on the 31st published
  on the 5th goes out the week of the 31st, and dates published together each
  get their own week. An event's post never goes out after the event starts: if the first
  free slot is too late, the first slot at all; if even that is too late, it
  posts as soon as you approve. A run that has already started (an exhibit)
  can post until the evening of its last day. Drafts are written one at a
  time, so pages published together get different slots.
- **When it doesn't draft.** A republish never drafts a page twice. A draft
  save and an event that is over, cancelled or postponed draft nothing.
  Neither does a page created already published: the seed, and **Publish on
  a never-saved page in the admin**. To get a social draft there, save a
  draft first, then publish.

**The migration that turned drafts on** (`20261001_170211_add_site_drafts`)
rebuilds the five content tables, because SQLite can't loosen a column in
place. Two bugs in the generated SQL were fixed by hand; keep the fixes if it
is ever regenerated:
- **The copy step read a `_status` column the old tables don't have.** It
  failed outright, which on Railway means a failed boot. It now writes
  `'published'` for every existing row. The column defaults to `'draft'`,
  which would have taken every page off the site.
- **Foreign keys were switched back on after the first table.** Dropping a
  parent table with them on cascades into its children (hours, story blocks,
  translations). They now stay off around the whole rebuild.

Checked on a scratch database holding listings with hours and story rows, a
bilingual story with all four block types, an event, a weekly event and a
spotlight:
- row counts identical across all 21 tables
- every row published
- no foreign-key violations
- everything still returned by the site's queries in both languages

**What this doesn't cover.** It governs the MCP path. A Claude Code session on
your Mac has other ways in, and those are governed by the written rule, not by
this server:
- your logged-in Chrome (the admin)
- `git push` / merging PRs
- a Railway shell
- the direct Postiz MCP

Branch protection on `main`, and removing `postiz-flamingo-county` once HQ is
live, make those harder.

## The link page

`flamingocounty.com/links` is what the bios point to, because Instagram and
TikTok captions can't hold a link. It follows the site's language like every
page (`/links` goes to `/es/links` or `/en/links`), and each bio adds its
platform: `/links?from=ig`, `?from=tt`, `?from=fb`.

**What's on it.** The **Link page (bio)** global, under *Page copy* in the
admin: a one-line tagline, then sections in order, each with an emoji, a title
in both languages and its buttons. A button has:
- an emoji and a short label, Spanish and English side by side (two plain
  fields, not Payload's translations: see below)
- a link: a path on the site **without** the language (`/events`,
  `/list-your-spot?type=listing`; the page adds `/es` or `/en`), or a full
  `https://` address. Or the kind **The newest published story**, which is
  looked up on every visit and shows the story's title under the label.
- **Featured**: shown as a big button at the top, above the sections.
- **Starts on / Ends on** (optional): shown only on those Miami days, both
  included. Set a seasonal button up ahead and it appears and goes by itself.

A section whose buttons are all featured or out of their dates isn't shown.
The first version was seeded by the migration `20261009_191159_seed_link_page`.
"This week" goes to the events board until there is a this-week page. Little
Havana is left off the page for now.

**Editing it.** It has drafts like the site's content:
- In the admin: **Save draft**, then **Publish** when it's right.
- Claude, over MCP: `findLinkPage` (with `draft: true`) to read it, then
  `updateLinkPage` with `draft: true` (anything else is refused) and the
  **whole** `sections` array with the change made: rows left out are removed.
  Then `hqRequestPublish` with `collection: "link-page"` (no id). You get one
  line per changed button in Telegram and tap Publish, as for any page.
  A link with `/es` or `/en` in it, or that is neither a site path nor
  `https://`, is refused even in a draft.

  Why two plain fields per language: the MCP tools drop array rows' ids and
  write one language per call, so a translated label inside these lists
  could not be changed over MCP without losing the other language.
  Tick **find** and **update** on *Link Page* for Claude's API key; new boxes
  start unticked.

**Clicks.** Every button goes through `/go/<from>?to=…` and is counted in
`hq-clicks` with the button's destination as `to`, so the growth review can
tell which buttons people use. Nothing is stored on the visitor.

## The Monday roundup

> **Off since 2026-10-11.** `WEEKLY_ROUNDUP_AUTO` in `src/lib/weeklyRoundup.ts`
> is false, so the hourly job drafts nothing. The owner moved the events post
> to a carousel per language (Monday for the week, Thursday for the weekend),
> with a list slide per city on its fountain loop. It has video slides, so the
> `events-carousel` skill renders it on the owner's machine and drafts it over
> MCP. What follows describes the job as it works when switched back on.

One post a week for the week's events, instead of one per event
(`src/lib/weeklyRoundup.ts`, the `weeklyRoundup` job in `src/jobs`).

- **When.** The job runs every hour at :15 and drafts on Mondays from 7 AM
  Miami time, so the draft is waiting when the 7:30 brief lists what needs
  you. Like the brief, the hour is checked in code because croner reads cron
  in the server's zone. The first run that finds events drafts the week; the
  later ones find the draft and stop, so a run missed during a deploy is made
  up an hour later.
- **Which week.** Monday to Sunday on Miami's calendar. An event is in it if
  it is published, not cancelled or postponed, and on at some point that
  week: a one-day event that day, an exhibit running all month once, under
  Monday. Last Sunday's 9PM–1AM night is not Monday's. A title that names a
  price leaves the event out. A week with nothing on drafts nothing.
- **Pictures.** A carousel for Facebook and Instagram:
  1. **The cover** (`src/lib/weekCover.tsx`, `/api/og/week/<date>?size=social`):
     ESTA SEMANA / THIS WEEK on the site's ink masthead, the dates on a
     yellow ticket, the seven days with the ones that have something on lit
     up, the count and the cities. It is the same layout every week in the
     brand's shared colours, with no mascot, because each mascot stands for
     its city. Only the drawn scene behind it changes week to week (Main
     Street plaza and the Hialeah gateway, in turn). A week whose events are
     all in Miami Lakes or all in Hialeah uses that city's scene. Little
     Havana is left out of the cover's branding for now; the cities line
     names only the cities of that week's events. The headline and
     dates stay inside the square the profile grid crops to.
  2. **One Spanish card per event**, the same `social` card an event's own
     post had, up to nine, so ten pictures at most (Instagram's limit). With
     more than nine events, starred ones go first, then the weekend's
     (Saturday and Sunday), then ones with a photo, then the earliest. The
     cards are shown in date order.
  All are 1080×1350 JPEGs in HQ media. If the cover can't be drawn, there is
  no draft, and the next hourly run tries again.
- **Caption.** Spanish, then English. A heading with the dates, then one line
  per event shown: an emoji for its kind, the day, the title, the city
  ("🤝 Sáb 17 · Clase de ciudadanía · Hialeah"). An exhibit that opened
  earlier reads "Hasta el lun 19". With more than nine events it adds "…y 2
  más en la web". It ends with a `/go/fb/<draft id>` link to `/es/this-week`,
  then any photo credits. No prices and no descriptions, and a missing
  translation is left out. Within 2,000 characters.
- **Time.** 11:30 that Monday, or the next free slot by Tuesday evening,
  keeping 3 hours from other waiting drafts (`pickPostTime`).
- **Never twice.** The draft carries `dedupeKey` `weekly-roundup:<monday>`,
  a unique column. The database refuses a second draft for the same week,
  whatever ran it. Rejecting the draft doesn't bring it back. Deleting it on a
  Monday does: the next hourly run drafts the week again.
- It is logged as `social.draft_created` and previewed in Telegram like any
  draft. Nothing is posted without your Approve.

**The week's page.** `/es/this-week` and `/en/this-week` (English slug in
both languages, like every route) list this week's events, Monday to
Sunday, under each day. Past days drop off as the week goes. The page is
indexable, in the sitemap, with the same event-list structured data as the
seasonal guides. It is the weekly "what to do this weekend" page from the
growth review's lever menu.

## Event stories

Events never get a feed post of their own (the owner's call, 2026-10-11).
Each one gets an **Instagram story** instead (`src/lib/eventStory.tsx`).
When an event goes from draft to published (your Publish tap, or Publish in
the admin), HQ writes one pending draft with **Format: Instagram story**:

- **Picture.** The event's Spanish `social` card (the 1080×1350 one the
  carousel uses) on a 1080×1920 story frame: the brand's pink-to-yellow
  ground, the card centred with an ink border, and FLAMINGOCOUNTY.COM in an
  ink box under it. Spanish, because the audience is Spanish-first. The
  stack stays clear of the top and bottom of the frame, where Instagram lays
  its own header and reply bar. One JPEG in HQ media.
- **Caption.** Instagram doesn't show a story's caption. It's there because
  every draft has one, and it's what you read in Telegram: the Spanish title,
  the day as the card writes it, the city, and the event's flamingocounty.com
  address. No prices and no description.
- **Time.** 9 AM Miami on the event's first day, however far off. If that
  has passed, or is less than 30 minutes away (the event is on today, or an
  exhibit is already running), the next 11:30 or 19:00 slot before the event
  starts; if none is left, it goes up as soon as you approve.
- **No spacing.** A story stays out of the 3-hour gap both ways: it doesn't
  push a feed post to another slot, feed posts don't push it, and neither
  preview warns about the other. Two events on the same day both go up at 9,
  as two frames in a row.
- **When it doesn't draft.** An event that is over, cancelled or postponed,
  or whose title names a price (in either language), gets no story. Nor does
  one whose card can't be drawn.
- **Never twice.** The draft carries `dedupeKey` `event-story:<event id>`, so
  a republish or a retry finds it and drafts nothing. Rejecting it doesn't
  bring it back.
- It is logged as `social.draft_created` and previewed in Telegram like any
  draft, under a first line that says **📲 Instagram story**. Approve sends
  it to Postiz as an Instagram story (`post_type: story`). A failure never
  stops the publish.

**The story rule.** A draft whose format is Instagram story goes to Instagram
only, with exactly one photo or video (`storyProblem` in
`src/lib/postiz.ts`). Saving one with Facebook or TikTok in it, or with no
file or two, is refused (Claude, the admin, the importers), and Approve checks
again.

## Things that are deliberate

- **The brief runs every hour and sends once.** The jobs queue has no timezone
  setting, and croner reads cron in the server's local zone: UTC on Railway,
  Eastern on a dev Mac. So the job runs every hour at :30 and only the 7 AM
  Miami run sends, which also stays correct across daylight saving. Completed
  jobs are deleted, so the other 23 runs leave nothing behind. This was found by
  running it: a fixed `11,12` UTC schedule queued for 15:30 UTC on a Mac.
- **The evening wrap follows the same pattern**, at :00, sending only in the
  8 PM Miami hour. It logs `wrap.sent`, which neither the brief nor the wrap
  lists as news. The brief counts its window only from `brief.sent`, so a wrap
  never moves it.
- **`src/instrumentation.ts` starts the job runner.** Payload's `autoRun` only
  starts for `getPayload({ cron: true })`, which the frontend never calls.
  Without this file, the brief would only run after someone logged in to the
  admin.
- **One runner, one instance.** This only works because SQLite pins the service
  to a single replica. A second replica would send every brief twice.
- **A ping never fails a form.** `recordEvent` swallows its own errors, and the
  Telegram call is not awaited. The test suite submits a listing request with
  the network down to check this.
- **Approve can't post twice.** The draft moves to `approved` before any Postiz
  call, so a later tap, or Telegram redelivering the webhook, finds it no longer
  pending. Taps that arrive *at the same time* (Telegram delivers webhooks
  concurrently) are stopped by an in-memory guard in `decideDraft`. That guard
  is sound only because the service runs as one process. Both cases are
  tested.
- **HQ media is private.** `hq-media` is staff-only and separate from the public
  `media`. Files go to Telegram and Postiz as uploads, not URLs, so nothing
  unpublished is ever publicly reachable. Only JPEG, PNG and MP4 are accepted:
  Instagram rejects WebP and Postiz accepts only MP4 video.
- **Postiz channel ids are looked up at approval time.** Reconnecting an account
  in Postiz mints a new id. If a platform isn't connected, the draft is marked
  `failed` with the reason, rather than scheduling to a dead channel.
- **The TikTok settings are fixed**: public, comments on, no duet or stitch,
  `DIRECT_POST`. They come from the instance's own `integrationSchema`. Change
  them in `lib/postiz.ts`.

## What comes next

2. **MCP for Claude**: built; see *Claude over MCP*. The growth review is
   built too (see *Growth review*). It runs when the owner sends `/review`.
3. **Social stats** — post checkpoints, account snapshots and tracking links
   are built (see *Measuring the posts*). The endpoints, checked against the
   live instance on 2026-10-01:
   - `GET /analytics/<channel id>?date=N` returns daily series for each
     platform, and the labels differ by platform. Facebook gives page
     impressions, media views, posts engagement and page followers. Instagram
     gives reach, likes, views, comments, shares, saves and replies. TikTok
     gives followers, following, total likes and videos.
   - `GET /analytics/post/<post id>?date=N` is the per-post route. An unknown
     id returns `[]`. It can't be checked with real data until something has
     been posted.
4. **A chat model in the bot**: built; see *Chatting with the bot*. It goes
   live when the owner sets `OPENROUTER_API_KEY` and `HQ_CHAT_MODEL` (H5).
5. **A dashboard view** in the admin, or the Voysi dashboard reading HQ over the
   API.
6. **Customer-facing agents**, and with them roles, least-privilege tools, evals
   and red-team tests.

## Story pipeline

A produced story (research, script, voice, cut) is made on the owner's Mac in
content-marketing-system, with its own approval gates. HQ can't read that repo, so a story
crosses over as one JSON **story pack**, generated from the approved topic by
`scripts/story_pack.py` and never edited by hand. HQ turns it into drafts:

| In the pack | Becomes | Goes live by |
| --- | --- | --- |
| Site story, English and Spanish | a `stories` draft | your **Publish** tap |
| "Did you know?" posts | `hq-social-drafts`, pillar `story`, pending | your **Approve** tap |
| A stage waiting on you | an `hq-events` row and an open task, shown in the brief | you deciding |

```sh
pnpm tsx scripts/import-story-pack.ts path/to/story-pack.json                 # dry run, needs no database
pnpm tsx scripts/import-story-pack.ts path/to/story-pack.json --apply --limit 2
```

`--only site,social,stage` imports part of it. `--start 2026-10-06` sets the Miami date of the first
post (11:30 AM, one every two days). Each pending post sends a Telegram preview as it is created,
so import a few at a time with `--limit`.

**What an import refuses**, in `src/lib/storyPack.ts`:
- a script that no longer hashes to the approval recorded when the owner said yes
- an article block marked as narration that is not, word for word, the approved script line
- a post that states a year, price or phone number its listed facts don't contain
- a post that leans on a *Reported* fact without saying who reported it
- an Instagram or TikTok post with no media

**What it never does:** publish, overwrite, or send anything on its own. A story with the same
slug, a post with the same caption or a task with the same title is skipped, not replaced, because
you may have edited it since. The caption rules mirror the Studio gate in the postiz repo
(`telegram-bridge/src/studio/gate.mjs`) and are kept in step by hand.

**Not built yet:** video. HQ downloads draft media from a public https URL, and a story's videos
are local files, so they need somewhere to be hosted until they are approved. Until then only text
posts (Facebook) are imported.

### Sending a finished video to HQ

A video made on the owner's computer reaches a draft in two steps, neither of which publishes anything:

1. `hqAddDraftMediaFromUpload` stores the file in `hq-media` and returns its id. In the content repo,
   `scripts/hq_upload.py FILE --delivery` makes a smaller delivery copy (Telegram previews are limited to 50 MB, and
   the upload to 50 MB) and sends it with the key from the Claude config.
2. The draft's `media` field takes that id (as for any media). The owner sees the video in Telegram with Approve and
   Reject, exactly as for a photo, and Approve uploads it to Postiz.

Instagram and TikTok drafts need the video attached, so this is the step that unblocks them.

## Facebook rule

Standing rule from the owner (2026-10-06): **a Facebook post is never text
only.** Every Facebook post carries a photo or video **and** a
flamingocounty.com link. It is enforced in code, not by habit:

- Saving a draft that includes Facebook needs at least one media file, and a
  caption with a flamingocounty.com link (`facebookProblem` in
  `src/lib/postiz.ts`). This covers Claude, the admin and the importers.
  HQ's own two-step auto-draft writes skip only the link check, since the
  tracking link is written in a second step.
- Approve checks it again, so an old or edited draft that breaks the rule is
  refused in Telegram instead of reaching Postiz.
- A page with no picture gets no auto-draft. Give the story a cover and
  publish it again. The Monday roundup always opens on its cover.
- The Studio's Facebook channel has `requiresMedia: true`.

## Published status

A draft moves to `published` on its own. The hourly stats job asks Postiz for
each scheduled draft whose time has passed; when every one of its posts reports
`PUBLISHED`, the draft is marked published and a `social.published` event is
logged. A post Postiz does not list, or one that is queued or errored, leaves
the draft `scheduled`. Published drafts keep getting their 24 h, 3 d and 7 d
stats and still appear in the social report. Drafts older than about nine days
are not looked at.

## The weekly vote on WhatsApp

Numbers that ticked "Want to vote every week?" (`vote-whatsapp-optins`) hear
about the vote on WhatsApp from 786-460-4851, only through the
Meta-approved Utility templates (`VOTE_TEMPLATES` in `src/lib/voteWhatsapp.ts`):

- **Welcome.** Sent right after a sign-up, or a sign-up again after BAJA. It
  answers what they just asked for, so it needs no tap. Test rows get it too.
- **"The vote is open."** Never on its own. The hourly `voteBroadcast` job
  (:10) sends you one Telegram message per open vote, with how many numbers
  would get it, and **[📣 Enviar a N] [Saltar]**. Only your tap sends. Each
  number gets it once per vote (`lastPollSentId`). A number that signed up
  from this same vote (they've voted) and any unsubscribed number are left
  out. If Twilio refuses some, a new button retries only those.
- **The winner.** Not yet. The template is approved; its button comes with
  the poll-winner message (PR #178).
- BAJA/STOP (lib/whatsappInbound.ts) unsubscribes everywhere. Nobody outside
  the table is ever messaged.
- **Off** with `HQ_VOTE_BROADCAST=off` (the offer; the welcome stays on while
  Twilio is configured).

