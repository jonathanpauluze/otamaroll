import { Mic } from 'lucide-react'
import { player } from '../audio/player'
import { noteNameWithOctave } from '../core/pitch'
import { formatNumber, t } from '../i18n'
import { practice } from '../practice/practice'
import { useStore } from '../state/store'
import { Stars } from './Stars'
import { usePractice } from './usePractice'
import { VoiceReview } from './VoiceReview'

/** Live mic feedback over the railway: heard note, waiting note, score. */
export function PracticeHud() {
  const snap = usePractice()
  const chart = useStore((s) => s.chart)
  const transpose = useStore((s) => s.transpose)
  const points = useStore((s) => s.points && !s.waitMode)
  if (!snap.listening) return null
  const r = snap.detected
  const note = r !== null ? Math.round(r) : null
  const cents = r !== null ? Math.round((r - Math.round(r)) * 100) : 0
  const waitingNote = snap.waiting !== null ? chart.notes[snap.waiting].midi + transpose : null
  const st = snap.stats
  return (
    <div className="hud" aria-live="polite">
      <span className="hud-heard">
        <Mic size={15} /> {note !== null ? <b>{noteNameWithOctave(note)}</b> : <span className="muted">{t.listening}</span>}
        {note !== null && <small>{cents > 0 ? `+${cents}` : cents}¢</small>}
      </span>
      {waitingNote !== null && (
        <span className="hud-wait">
          {t.waitingFor} <b>{noteNameWithOctave(waitingNote)}</b>
        </span>
      )}
      {st && st.judged > 0 && points && (
        <span className="hud-score">
          <b>{formatNumber(st.score)}</b> {t.pts} · {st.percent}%
          {st.multiplier > 1 && <span className="hud-combo">×{st.multiplier}</span>}
        </span>
      )}
      {st && st.judged > 0 && !points && (
        <span className="hud-score">
          <b>{st.percent}%</b> · {st.hits}/{st.judged} {t.hits}
          {st.streak > 1 && ` · ${st.streak} ${t.streakLabel}`}
        </span>
      )}
    </div>
  )
}

/** Shown when the song ends with the mic on. */
export function PracticeResult() {
  const snap = usePractice()
  const r = snap.result
  if (!snap.ended || !r) return null
  const st = r.stats
  return (
    <div className="modal-backdrop" onClick={() => practice.dismissResult()}>
      <div className="modal result" role="dialog" aria-modal="true" aria-label={t.resultTitle} onClick={(e) => e.stopPropagation()}>
        <h2>{t.resultTitle}</h2>
        {r.scored ? (
          <>
            <Stars count={r.stars} size={40} animate />
            <p className="result-score">
              {formatNumber(st.score)} <small>{t.pts}</small>
            </p>
            {r.isBest && r.previousBest && <p className="result-best">{t.newBest}</p>}
            <p>
              {st.percent}% · {t.resultLine(st.hits, st.judged)}
            </p>
            <p className="muted">
              {t.bestStreak}: {st.bestStreak}
              {r.previousBest && !r.isBest && ` · ${t.bestScore}: ${formatNumber(r.previousBest.score)} ${t.pts}`}
            </p>
            {!r.counted && <p className="muted small">{t.notCounted}</p>}
          </>
        ) : (
          <>
            <p className="result-percent">{st.percent}%</p>
            <p>{t.resultLine(st.hits, st.judged)}</p>
            <p className="muted">
              {t.bestStreak}: {st.bestStreak}
            </p>
          </>
        )}
        <VoiceReview result={r} />
        <div className="group">
          <button onClick={() => practice.dismissResult()}>{t.close}</button>
          <button
            className="primary"
            onClick={() => {
              practice.restart()
              player.seek(0)
              void player.play()
            }}
          >
            {t.playAgain}
          </button>
        </div>
      </div>
    </div>
  )
}
