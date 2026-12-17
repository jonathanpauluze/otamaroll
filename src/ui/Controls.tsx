import { useState } from 'react'
import { player } from '../audio/player'
import { noteNameWithOctave } from '../core/pitch'
import { t } from '../i18n'
import { RATE_MAX, RATE_MIN, ZOOM_MAX, ZOOM_MIN, useStore } from '../state/store'
import { formatTime, useIsPlaying, useSongTime } from './usePlayback'

export function Controls() {
  const playing = useIsPlaying()
  const time = useSongTime()
  const s = useStore()
  const [open, setOpen] = useState(false)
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
        <button className={`icon only-short ${open ? 'on' : ''}`} title={t.settings} aria-label={t.settings} aria-expanded={open} onClick={() => setOpen(!open)}>
          ⚙
        </button>
      </div>

      <div className={`row settings ${open ? 'open' : ''}`}>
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
