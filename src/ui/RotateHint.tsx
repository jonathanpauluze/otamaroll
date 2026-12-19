import { useEffect, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { t } from '../i18n'

const KEY = 'otamaroll.rotateHintDismissed'
/** Same query as the one-bar layout in index.css. */
const LANDSCAPE = '(orientation: landscape) and (max-height: 520px)'

/** A suggestion, not a lock: a phone held sideways still works, the stem is just short. */
export function RotateHint() {
  const [landscape, setLandscape] = useState(() => matchMedia(LANDSCAPE).matches)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(KEY) === '1')

  useEffect(() => {
    const mq = matchMedia(LANDSCAPE)
    const on = () => setLandscape(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  if (!landscape || dismissed) return null
  return (
    <div className="rotate-hint" role="status">
      <RotateCcw size={16} />
      <span>{t.rotateHint}</span>
      <button
        className="ghost icon-only"
        aria-label={t.close}
        onClick={() => {
          localStorage.setItem(KEY, '1')
          setDismissed(true)
        }}
      >
        <X size={16} />
      </button>
    </div>
  )
}
