import { QuickControls } from './PracticeControls'
import { Minimize, Mic, Pause, Play, SkipBack, SlidersHorizontal } from 'lucide-react'
import { player } from '../audio/player'
import { t } from '../i18n'
import { RATE_MAX, RATE_MIN, useStore } from '../state/store'
import { formatTime, useIsPlaying, useSongTime } from './usePlayback'

/** Bottom bar: transport, tempo, mic and the settings button. */
export function Controls({ focused, onRestore }: { focused: boolean; onRestore: () => void }) {
  const playing = useIsPlaying()
  const time = useSongTime()
  const s = useStore()
  if (focused) {
    return (
      <div className="practice-actions">
        <button className="icon" aria-label={playing ? t.pause : t.play} onClick={() => void player.toggle()}>
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className="icon" aria-label={t.showControls} data-tip={t.showControls} data-tip-align="end" onClick={onRestore}>
          <Minimize size={18} />
        </button>
      </div>
    )
  }
  const duration = player.duration
  const pct = (v: number) => `${(v / Math.max(duration, 0.001)) * 100}%`

  return (
    <div className="controls">
      <div className="row transport">
        <button className="icon" aria-label={t.restart} data-tip={t.restart} onClick={() => player.seek(s.loopA ?? 0)}>
          <SkipBack size={20} />
        </button>
        <button className="icon primary" aria-label={playing ? t.pause : t.play} data-tip={playing ? t.pause : t.play} onClick={() => void player.toggle()}>
          {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
        <span className="time">{formatTime(time)}</span>
        <div className="seek">
          {s.loopA !== null && (
            <div className="loop-band" style={{ left: pct(s.loopA), width: s.loopB !== null ? pct(s.loopB - s.loopA) : `calc(100% - ${pct(s.loopA)})` }} />
          )}
          <input
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={Math.max(0, Math.min(time, duration))}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label={t.position}
          />
        </div>
        <span className="time duration">{formatTime(duration)}</span>
        <label className="tempo only-wide" title={t.tempo}>
          <span>
            {t.tempo} <b>{Math.round(s.rate * 100)}%</b>
          </span>
          <input type="range" min={RATE_MIN} max={RATE_MAX} step={0.05} value={s.rate} onChange={(e) => s.setRate(Number(e.target.value))} onDoubleClick={() => s.setRate(1)} />
        </label>
        <QuickControls />
        <button
          className={`icon mic ${s.micOn ? 'on mic-on' : ''}`}
          data-tip={s.editing ? t.micEditingTip : s.micOn ? t.micStopTip : t.micTip}
          data-tip-align="end"
          aria-label={s.micOn ? t.micStop : t.micListen}
          aria-pressed={s.micOn}
          // aria-disabled (not disabled) so the tooltip still explains why.
          aria-disabled={s.editing}
          onClick={() => !s.editing && s.setMicOn(!s.micOn)}
        >
          <Mic size={20} />
          <span className="mic-label">{s.micOn ? t.micShortOn : t.micShort}</span>
        </button>
        <button className={`icon ${s.settingsOpen ? 'on' : ''}`} aria-label={t.settings} data-tip={t.settingsTip} data-tip-align="end" aria-expanded={s.settingsOpen} onClick={() => s.setSettingsOpen(!s.settingsOpen)}>
          <SlidersHorizontal size={20} />
        </button>
      </div>
    </div>
  )
}
