import { X } from 'lucide-react'
import { LogoLockup } from './Logo'
import { t } from '../i18n'
import { onModalScroll } from './modal'

/** Libraries shipped in the app, with their licences (from each package.json). */
const LIBS: [name: string, licence: string, url: string][] = [
  ['React', 'MIT', 'https://react.dev'],
  ['PixiJS', 'MIT', 'https://pixijs.com'],
  ['Tone.js', 'MIT', 'https://tonejs.github.io'],
  ['@tonejs/midi', 'MIT', 'https://github.com/Tonejs/Midi'],
  ['pitchy', 'MIT', 'https://github.com/ianprime0509/pitchy'],
  ['Zustand', 'MIT', 'https://github.com/pmndrs/zustand'],
  ['Lucide', 'ISC', 'https://lucide.dev'],
]

const SOURCE_URL = 'https://github.com/jonathanpauluze/otamaroll'
const YEAR = new Date().getFullYear()

/** What the app is, that it is unofficial, and whose rights are whose. */
export function About({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal about" onScroll={onModalScroll} role="dialog" aria-modal="true" aria-label={t.about} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="about-logo">
            <LogoLockup />
          </span>
          <button className="ghost icon-only" onClick={onClose} aria-label={t.close}>
            <X size={20} />
          </button>
        </div>
        <p>{t.aboutIntro}</p>

        <h3>{t.inspirationTitle}</h3>
        <p>
          {t.inspirationIntro}{' '}
          <a href="https://www.instagram.com/moshibass/" target="_blank" rel="noreferrer">Nelson Silva (@moshibass)</a>{' '}
          {t.inspirationSource}{' '}
          <a href="https://www.instagram.com/otamatone.us/" target="_blank" rel="noreferrer">Otamatone US</a>{t.inspirationSuffix}{' '}
          {t.inspirationTrack}
        </p>

        <h3>{t.aboutUnofficialTitle}</h3>
        <p>{t.aboutUnofficial}</p>

        <h3>{t.aboutSongsTitle}</h3>
        <p>{t.aboutSongs}</p>

        <h3>{t.aboutPrivacyTitle}</h3>
        <p>{t.aboutPrivacy}</p>

        <h3>{t.aboutAiTitle}</h3>
        <p>{t.aboutAi}</p>

        <h3>{t.aboutSoftwareTitle}</h3>
        <ul className="about-libs">
          {LIBS.map(([name, licence, url]) => (
            <li key={name}>
              <a href={url} target="_blank" rel="noreferrer">{name}</a>
              <span className="muted">{licence}</span>
            </li>
          ))}
        </ul>

        <p className="muted small about-copy">
          {t.aboutCopyright(YEAR)}{' '}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer">{t.aboutSource}</a>
        </p>
      </div>
    </div>
  )
}
