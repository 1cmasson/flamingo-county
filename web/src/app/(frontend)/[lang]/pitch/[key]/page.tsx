import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { isLang, type Lang } from '../../../../../i18n'
import { loadPitch, pitchFileUrl } from '../../../../../lib/pitches'
import { PageShell } from '../../../../../components/PageShell'
import { PitchVideo } from '../../../../../components/PitchVideo'
import s from '../../../../../components/pitch.module.css'

/**
 * A private pitch page (lib/pitches.ts): the sample videos we made for one
 * business, watermarked, with both language cuts. The key in the URL is the
 * only lock: a wrong one is a plain 404, the page is never indexed and
 * robots.txt closes it, it sends no referrer, and the visit counter stores
 * it without the key.
 */
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ lang: string; key: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, key } = await params
  const pitch = isLang(lang) ? await loadPitch(key) : null
  return {
    title: pitch ? pitch.copy[lang as Lang].title : undefined,
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  }
}

export default async function PitchPage({ params }: Props) {
  const { lang, key } = await params
  if (!isLang(lang)) notFound()
  const pitch = await loadPitch(key)
  if (!pitch) notFound()
  const L = lang as Lang
  const c = pitch.copy[L]
  const other: Lang = L === 'es' ? 'en' : 'es'
  const label: Record<Lang, string> = L === 'es' ? { es: 'Español', en: 'Inglés' } : { es: 'Spanish', en: 'English' }

  return (
    <PageShell>
      <main className={s.page}>
        <section className={`${s.card} ${s.intro}`}>
          <div className={s.top}>
            <p className={s.kicker}>{c.kicker}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- a private file behind the key, not an optimisable public image */}
            <img className={s.logo} src={pitchFileUrl(key, pitch.logo)} alt={pitch.business} draggable={false} />
          </div>
          <h1 className={s.title}>{c.title}</h1>
          <p className={s.lead}>{c.lead}</p>
          <p className={s.note}>{c.preview}</p>
        </section>

        <div className={s.grid}>
          {pitch.stories.map((story, i) => (
            <article key={i} className={`${s.card} ${s.story}`}>
              <PitchVideo
                first={L}
                cuts={[L, other].map((l) => ({
                  lang: l,
                  label: label[l],
                  src: pitchFileUrl(key, story.video[l]),
                  poster: pitchFileUrl(key, story.poster[l]),
                  seconds: story.seconds[l],
                }))}
              />
              <div className={s.body}>
                <h2 className={s.h2}>{story.title[L]}</h2>
                <p className={s.blurb}>{story.blurb[L]}</p>
              </div>
            </article>
          ))}
        </div>

        <section className={`${s.card} ${s.contact}`}>
          {c.contact} <a href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a>
        </section>
      </main>
    </PageShell>
  )
}
