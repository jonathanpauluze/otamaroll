import { Mic } from 'lucide-react'
import { player } from '../audio/player'
import { noteNameWithOctave } from '../core/pitch'
import { t } from '../i18n'
import { practice } from '../practice/practice'
import { useStore } from '../state/store'
import { usePractice } from './usePractice'

/** Live mic feedback over the railway: heard note, waiting note, score. */
export function PracticeHud() {
  const snap = usePractice()
  const chart = useStore((s) => s.chart)
  const transpose = useStore((s) => s.transpose)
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
      {st && st.judged > 0 && (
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
  if (!snap.ended || !snap.stats) return null
  const st = snap.stats
  return (
    <div className="modal-backdrop" onClick={() => practice.dismissResult()}>
      <div className="modal result" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>{t.resultTitle}</h2>
        <p className="result-percent">{st.percent}%</p>
        <p>{t.resultLine(st.hits, st.judged)}</p>
        <p className="muted">
          {t.bestStreak}: {st.bestStreak}
        </p>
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
