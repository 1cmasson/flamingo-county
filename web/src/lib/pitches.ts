import { promises as fs } from 'fs'
import path from 'path'
import type { Lang } from '../i18n'

/**
 * Private pitch pages: sample videos made for one business, shown on our own
 * domain at /<lang>/pitch/<key> before it has agreed to anything.
 *
 * Nothing about a pitch is in this repository, which is public: the copy, the
 * business's logo, the watermarked videos and the key itself live in one
 * folder per pitch under `pitchDir()`, named by the key, with a `pitch.json`
 * manifest (the `Pitch` type below). The key is the only lock, as with a
 * partner's dashboard: the page and its files are a plain 404 without it, are
 * never indexed (robots.txt and noindex), send no referrer, and the visit
 * counter stores the path without the key (lib/visits.ts).
 *
 * In production the folder is beside the public media on the volume
 * (`/data/media/pitch`); locally it is `web/pitch-media`, which git ignores.
 */
export const pitchDir = (): string =>
  process.env.PITCH_DIR
    ? process.env.PITCH_DIR
    : process.env.MEDIA_DIR
      ? path.join(process.env.MEDIA_DIR, 'pitch')
      : path.resolve(process.cwd(), 'pitch-media')

type Both = Record<Lang, string>

export type PitchStory = {
  title: Both
  blurb: Both
  /** File names in the pitch's folder, one cut per language. */
  video: Both
  poster: Both
  /** Seconds, for the label under the player. */
  seconds: Both
}

export type Pitch = {
  business: string
  /** A file in the pitch's folder: the business's own logo, used with its OK to pitch it. */
  logo: string
  copy: Record<
    Lang,
    {
      kicker: string
      title: string
      lead: string
      preview: string
      contact: string
      contactEmail: string
    }
  >
  stories: PitchStory[]
}

const KEY = /^[A-Za-z0-9_-]{20,64}$/
const FILE = /^[a-z0-9][a-z0-9._-]{0,80}\.(mp4|jpg|png)$/

export const isPitchKey = (key: string): boolean => KEY.test(key)

export async function loadPitch(key: string): Promise<Pitch | null> {
  if (!isPitchKey(key)) return null
  try {
    const raw = await fs.readFile(path.join(pitchDir(), key, 'pitch.json'), 'utf8')
    return JSON.parse(raw) as Pitch
  } catch {
    return null
  }
}

/** The files a pitch's page may load: only those its manifest names. */
export function pitchFiles(p: Pitch): Set<string> {
  const names = [p.logo, ...p.stories.flatMap((s) => [s.video.es, s.video.en, s.poster.es, s.poster.en])]
  return new Set(names.filter((n) => FILE.test(n)))
}

export const pitchFileUrl = (key: string, file: string): string => `/api/pitch/${key}/${file}`
