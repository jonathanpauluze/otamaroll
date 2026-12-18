import { useState } from 'react'
import { player } from '../audio/player'
import { noteNameWithOctave } from '../core/pitch'
import { t } from '../i18n'
import { isCalibrated, type SwitchPos } from '../core/profile'
import { RATE_MAX, RATE_MIN, ZOOM_MAX, ZOOM_MIN, activeProfile, useStore } from '../state/store'
import { formatTime, useIsPlaying, useSongTime } from './usePlayback'

export function Controls({ onCalibrate }: { onCalibrate: () => void }) {
  const playing = useIsPlaying()
  const time = useSongTime()
  const s = useStore()
  const [open, setOpen] = useState(false)
  const profile = activeProfile(s)
  const duration = player.duration
  const pct = (v: number) => `${(v / Math.max(duration, 0.001)) * 100}%`

  return (
    <div className="controls">
      <div className="row transport">
        <button className="icon" title={t.restart} aria-label={t.restart} onClick={() => player.seek(s.loopA ?? 0)}>
          ⏮
        </button>
        <button className="icon primary" title={playing ? t.pause : t.play} aria-label={playing ? t.pause : t.play} onClick={() => void player.toggle()}>
          {playing ? '⏸' : '▶'}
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
            aria-label="Posição"
          />
        </div>
        <span className="time">{formatTime(duration)}</span>
        <button
          className={`icon ${s.micOn ? 'on mic-on' : ''}`}
          title={s.micOn ? t.micStop : t.micListen}
          aria-label={s.micOn ? t.micStop : t.micListen}
          aria-pressed={s.micOn}
          onClick={() => s.setMicOn(!s.micOn)}
        >
          🎤
        </button>
        <button className={`icon only-short ${open ? 'on' : ''}`} title={t.settings} aria-label={t.settings} aria-expanded={open} onClick={() => setOpen(!open)}>
          ⚙
        </button>
      </div>

      {open && <div className="sheet-backdrop" onClick={() => setOpen(false)} />}
      <div className={`row settings ${open ? 'open' : ''}`}>
        <div className="sheet-head">
          <span className="grabber" />
          <b>{t.settings}</b>
          <button className="ghost" onClick={() => setOpen(false)} aria-label={t.close}>
            ✕
          </button>
        </div>
        <div className="field">
          <span>
            {t.instrument} {profile.estimated && <em className="tag">{t.estimated}</em>}
          </span>
          <div className="group">
            <select value={profile.id} onChange={(e) => s.setActiveProfile(e.target.value)} aria-label={t.instrument}>
              {s.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button onClick={onCalibrate}>{t.calibrate}</button>
            {isCalibrated(profile) && (
              <button
                title={t.resetCalibrationHint}
                onClick={() => {
                  if (confirm(t.resetCalibrationConfirm)) s.resetProfile(profile.id)
                }}
              >
                {t.resetCalibration}
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <span>{t.switchPos}</span>
          <div className="group">
            {(['low', 'mid', 'high'] as SwitchPos[]).map((sw) => (
              <button key={sw} className={profile.switch === sw ? 'on' : ''} onClick={() => s.setSwitch(sw)}>
                {t.switchLabels[sw]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>{t.linesLabel}</span>
          <div className="group">
            <button className={s.hideUnused ? 'on' : ''} onClick={() => s.setHideUnused(true)}>{t.onlyUsed}</button>
            <button className={!s.hideUnused ? 'on' : ''} onClick={() => s.setHideUnused(false)}>{t.allNotes}</button>
          </div>
        </div>

        <label className="field">
          <span>
            {t.tempo} <b>{Math.round(s.rate * 100)}%</b>
          </span>
          <input type="range" min={RATE_MIN} max={RATE_MAX} step={0.05} value={s.rate} onChange={(e) => s.setRate(Number(e.target.value))} onDoubleClick={() => s.setRate(1)} />
        </label>

        <label className="field">
          <span>{t.zoom}</span>
          <input type="range" min={ZOOM_MIN} max={ZOOM_MAX} step={10} value={s.zoom} onChange={(e) => s.setZoom(Number(e.target.value))} />
        </label>

        <div className="field">
          <span>
            {t.transpose} <b>{s.transpose > 0 ? `+${s.transpose}` : s.transpose}</b>
          </span>
          <div className="group">
            <button onClick={() => s.setTranspose(s.transpose - 12)} title={`${t.octave} −`}>−8ª</button>
            <button onClick={() => s.setTranspose(s.transpose - 1)} title={`${t.semitone} −`}>−½</button>
            <button onClick={() => s.setTranspose(s.transpose + 1)} title={`${t.semitone} +`}>+½</button>
            <button onClick={() => s.setTranspose(s.transpose + 12)} title={`${t.octave} +`}>+8ª</button>
            <button onClick={s.autoTranspose} title={t.autoHint}>{t.auto}</button>
          </div>
        </div>

        <div className="field">
          <span>
            {t.loop}{' '}
            <b>
              {s.loopA !== null ? formatTime(s.loopA) : '–'} → {s.loopB !== null ? formatTime(s.loopB) : '–'}
            </b>
          </span>
          <div className="group" title={t.loopHint}>
            <button className={s.loopA !== null ? 'on' : ''} onClick={() => s.setLoopA(Math.max(0, player.visualTime()))}>{t.loopA}</button>
            <button className={s.loopB !== null ? 'on' : ''} onClick={() => s.setLoopB(Math.max(0, player.visualTime()))}>{t.loopB}</button>
            <button onClick={s.clearLoop} title={t.loopClear} aria-label={t.loopClear}>✕</button>
          </div>
        </div>

        <div className="field">
          <span>{t.guide}</span>
          <div className="group">
            <button className={s.guideMuted ? '' : 'on'} onClick={() => s.setGuide(s.guideVolume, !s.guideMuted)} title={s.guideMuted ? t.unmute : t.mute}>
              {s.guideMuted ? '🔇' : '🔊'}
            </button>
            <input type="range" min={0} max={1} step={0.05} value={s.guideVolume} onChange={(e) => s.setGuide(Number(e.target.value), false)} aria-label={t.guide} />
          </div>
        </div>

        <div className="field">
          <span>
            {t.micMode} <b>±{s.toleranceCents}¢</b>
          </span>
          <div className="group wrap">
            <button className={s.waitMode ? 'on' : ''} onClick={() => s.setMicSettings({ waitMode: !s.waitMode })} title={t.waitHint}>
              {t.waitMode}
            </button>
            <button className={s.octaveStrict ? '' : 'on'} onClick={() => s.setMicSettings({ octaveStrict: !s.octaveStrict })}>
              {s.octaveStrict ? t.octaveExact : t.octaveAny}
            </button>
            <button className={s.guideWithMic ? 'on' : ''} onClick={() => s.setMicSettings({ guideWithMic: !s.guideWithMic })} title={t.guideWithMicHint}>
              {t.guideWithMic}
            </button>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={s.toleranceCents}
            onChange={(e) => s.setMicSettings({ toleranceCents: Number(e.target.value) })}
            aria-label={t.tolerance}
          />
        </div>

        <div className="field">
          <span>{t.countIn}</span>
          <div className="group">
            <button className={s.countIn ? 'on' : ''} onClick={() => s.setCountIn(!s.countIn)}>{s.countIn ? '1·2·3·4' : 'off'}</button>
          </div>
        </div>

        <div className="field">
          <span>{t.naming}</span>
          <div className="group">
            <button className={s.naming === 'letters' ? 'on' : ''} onClick={() => s.setNaming('letters')}>{t.letters}</button>
            <button className={s.naming === 'solfege' ? 'on' : ''} onClick={() => s.setNaming('solfege')}>{t.solfege}</button>
          </div>
        </div>
      </div>
      <p className="hint muted">
        {t.shortcuts} · {rangeLabel(s.chart.notes.map((n) => n.midi + s.transpose))}
      </p>
    </div>
  )
}

function rangeLabel(midis: number[]) {
  if (midis.length === 0) return ''
  return `${noteNameWithOctave(Math.min(...midis))}–${noteNameWithOctave(Math.max(...midis))}`
}
