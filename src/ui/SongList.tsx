import { Music, X } from 'lucide-react'
import { noteNameWithOctave } from '../core/pitch'
import { loadRecords, songKey } from '../core/records'
import { SONGS, songChart } from '../core/songs'
import { noteRange } from '../core/transpose'
import { formatNumber, getLang, t } from '../i18n'
import { useStore } from '../state/store'
import { formatTime } from './usePlayback'
import { onModalScroll } from './modal'
import { Stars } from './Stars'

/** Built-in songs: pick one to load it. */
export function SongList({ onClose }: { onClose: () => void }) {
  const current = useStore((s) => s.chart.title)
  const loadChart = useStore((s) => s.loadChart)
  const lang = getLang()
  const showRecords = useStore((s) => s.points)
  const records = showRecords ? loadRecords() : {}

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal songs" onScroll={onModalScroll} role="dialog" aria-modal="true" aria-label={t.songsTitle} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t.songsTitle}</h2>
          <button className="ghost icon-only" onClick={onClose} aria-label={t.close}>
            <X size={20} />
          </button>
        </div>
        <p className="muted small">{t.songsHint}</p>
        <ul className="song-list">
          {SONGS.map((song) => {
            const chart = songChart(song, lang)
            const r = noteRange(chart.notes)!
            const last = chart.notes[chart.notes.length - 1]
            const isCurrent = current === song.title['pt-BR'] || current === song.title.en
            const best = records[songKey(chart.notes)]?.best
            return (
              <li key={song.id}>
                <button
                  className={isCurrent ? 'song on' : 'song'}
                  aria-current={isCurrent}
                  onClick={() => {
                    loadChart(chart)
                    onClose()
                  }}
                >
                  <Music size={18} className="song-icon" />
                  <span className="song-name">
                    {chart.title}
                    {best && (
                      <span className="song-best" title={`${t.bestScore}: ${formatNumber(best.score)} ${t.pts}`}>
                        <Stars count={best.stars} size={13} />
                      </span>
                    )}
                  </span>
                  <span className="song-meta muted">
                    {noteNameWithOctave(r.low)}–{noteNameWithOctave(r.high)} · {formatTime(last.time + last.duration)}
                    {isCurrent && <em> · {t.playing}</em>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
