import { Star } from 'lucide-react'
import { t } from '../i18n'

/**
 * 0–3 stars. `animate` (result screen): the empty stars show first, then each one won
 * fills in turn with a pop and a glow.
 */
export function Stars({ count, size = 16, animate = false }: { count: number; size?: number; animate?: boolean }) {
  return (
    <span className={`stars${animate ? ' pop' : ''}`} role="img" aria-label={t.starsLabel(count)}>
      {[0, 1, 2].map((i) => {
        const won = i < count
        if (!animate) {
          return <Star key={i} size={size} className={won ? 'star on' : 'star'} fill={won ? 'currentColor' : 'none'} />
        }
        return (
          <span key={i} className="star-slot" style={{ width: size, height: size }}>
            <Star size={size} className="star" fill="none" />
            {won && (
              <>
                <span className="star-glow" style={{ animationDelay: `${0.35 + i * 0.4}s` }} />
                <Star size={size} className="star on star-fill" fill="currentColor" style={{ animationDelay: `${0.35 + i * 0.4}s` }} />
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}
