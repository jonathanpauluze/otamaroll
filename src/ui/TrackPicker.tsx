import type { ParsedMidi } from '../core/midiImport'
import { t } from '../i18n'

interface Props {
  parsed: ParsedMidi
  onPick: (trackIndex: number) => void
  onCancel: () => void
}

export function TrackPicker({ parsed, onPick, onCancel }: Props) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>{t.pickTrack}</h2>
        <p className="muted">{parsed.title}</p>
        <p className="warning">⚠️ {t.monoWarning}</p>
        <ul className="track-list">
          {parsed.tracks.map((tr) => (
            <li key={tr.index}>
              <button onClick={() => onPick(tr.index)}>
                <strong>{tr.name}</strong>
                <span className="muted">
                  {tr.instrument && `${tr.instrument} · `}
                  {tr.noteCount} {t.notes}
                  {tr.chordNotes > 0 && ` · ${tr.chordNotes} ${t.chordNotes}`}
                  {tr.isPercussion && ` · ${t.percussion}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button className="ghost" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </div>
  )
}
