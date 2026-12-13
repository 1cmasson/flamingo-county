'use client'

import { useState } from 'react'
import s from './pitch.module.css'

type Cut = { lang: 'es' | 'en'; label: string; src: string; poster: string; seconds: string }

/**
 * One story of a pitch page (lib/pitches.ts): the player with a switch
 * between the Spanish and the English cut. No download button, no
 * picture-in-picture, no right-click menu. These only stop the casual copy;
 * the watermark burnt into the preview is what keeps a copied file from
 * being usable.
 */
export function PitchVideo({ cuts, first }: { cuts: Cut[]; first: 'es' | 'en' }) {
  const [lang, setLang] = useState(first)
  const cut = cuts.find((c) => c.lang === lang) ?? cuts[0]
  return (
    <div className={s.player} onContextMenu={(e) => e.preventDefault()}>
      <video
        key={cut.src}
        className={s.video}
        src={cut.src}
        poster={cut.poster}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
      />
      <div className={s.switch} role="group">
        {cuts.map((c) => (
          <button
            key={c.lang}
            type="button"
            className={c.lang === lang ? s.on : undefined}
            aria-pressed={c.lang === lang}
            onClick={() => setLang(c.lang)}
          >
            {c.label} · {c.seconds}
          </button>
        ))}
      </div>
    </div>
  )
}
