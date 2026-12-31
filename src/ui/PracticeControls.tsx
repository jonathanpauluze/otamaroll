import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Repeat, Volume2, VolumeX, X } from 'lucide-react'
import { beginSelection, playSelection } from '../state/loopEditor'
import { noteSpans, selectSpan } from '../core/loopSelection'
import { player } from '../audio/player'
import { t } from '../i18n'
import { RATE_MAX, RATE_MIN, useStore } from '../state/store'
import { formatTime, useSongTime } from './usePlayback'

export function TempoControl() {
  const { rate, setRate } = useStore()
  return (
    <div className="field">
      <div className="quick-title">
        <span>{t.tempo} <b>{Math.round(rate * 100)}%</b></span>
        <button className="ghost" disabled={rate === 1} onClick={() => setRate(1)}>{t.normalSpeed}</button>
      </div>
      <input type="range" aria-label={t.tempo} min={RATE_MIN} max={RATE_MAX} step={0.05} value={rate}
        aria-valuetext={Math.round(rate * 100) + '%'} onChange={e => setRate(Number(e.target.value))} />
    </div>
  )
}

export function LoopControl({ close }: { close?: () => void }) {
  const { loopA, loopB, clearLoop, chart, editing } = useStore()
  const time = useSongTime()
  if (editing || !chart.notes.length) return null
  function recent(seconds: number) {
    const end = Math.min(player.duration, player.visualTime())
    if (end <= 0) return
    close?.()
    playSelection(selectSpan(noteSpans(chart.notes), Math.max(0, end - seconds), end))
  }
  return (
    <div className="field">
      <span>{t.loop}</span>
      <div className="group loop-keys">
        <button onClick={() => { close?.(); beginSelection() }}>
          <Repeat size={16} />
          {loopA === null ? t.selectLoop : formatTime(loopA) + ' – ' + (loopB === null ? '…' : formatTime(loopB))}
        </button>
        {loopA !== null && <button onClick={clearLoop} title={t.loopClear} aria-label={t.loopClear}><X size={16} /></button>}
      </div>
      <div className="group recent-loop">
        <span>{t.lastSeconds}</span>
        {[3, 5, 10].map(n => <button key={n} disabled={time <= 0} onClick={() => recent(n)}>{n} s</button>)}
      </div>
    </div>
  )
}

export function GuideControl() {
  const { guideMuted, guideVolume, setGuide, micOn, guideWithMic } = useStore()
  const muted = guideMuted || !guideVolume
  const silent = micOn && !guideWithMic
  return (
    <div className="field">
      <span>{t.guide} <b>{Math.round(guideVolume * 100)}%</b></span>
      <div className="group">
        <button className={muted ? '' : 'on'} aria-label={muted ? t.unmute : t.mute}
          title={muted ? t.unmute : t.mute} onClick={() => setGuide(guideVolume || 0.6, !muted)}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <input type="range" min={0} max={1} step={0.05} value={guideVolume} aria-label={t.guide}
          aria-valuetext={Math.round(guideVolume * 100) + '%'} onChange={e => setGuide(Number(e.target.value), false)} />
      </div>
      {silent && <small>{t.guideSuppressed}</small>}
    </div>
  )
}

type Panel = 'loop' | 'volume' | 'all'

export function QuickControls() {
  const s = useStore()
  const [panel, setPanel] = useState<Panel | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const muted = s.guideMuted || !s.guideVolume || (s.micOn && !s.guideWithMic)
  const loop = s.loopA !== null

  useEffect(() => {
    if (!panel) return
    const outside = (e: Event) => {
      const target = e.target
      if (!(target instanceof Element) || root.current?.contains(target)) return
      // Keep the markers available while scrubbing, restarting or playing.
      if (target.closest('.seek, .transport > button.primary, .transport > button:first-child')) return
      setPanel(null)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setPanel(null)
      trigger.current?.focus()
    }
    const resize = () => setPanel(null)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', resize)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', resize)
    }
  }, [panel])

  function button(kind: Panel, label: string) {
    return {
      'aria-label': label,
      'aria-expanded': panel === kind,
      'data-tip': panel ? undefined : label,
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        trigger.current = e.currentTarget
        setPanel(panel === kind ? null : kind)
      },
    }
  }

  return (
    <div className="quick-controls" ref={root}>
      <button disabled={s.editing || !s.chart.notes.length} {...button('loop', t.loop)} className={'icon only-wide' + (loop ? ' marked' : '')}>
        <Repeat size={19} />
      </button>
      <button {...button('volume', t.guide)} className="icon only-wide">
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>
      <button {...button('all', t.quick)} className={'tempo-pick' + (loop ? ' marked' : '')}>
        {Math.round(s.rate * 100)}% <ChevronDown size={13} />
      </button>
      {panel && (
        <div className="quick-panel" role="group" aria-label={t.quick}>
          {panel === 'all' && <TempoControl />}
          {panel !== 'volume' && <LoopControl close={() => setPanel(null)} />}
          {panel !== 'loop' && <GuideControl />}
        </div>
      )}
    </div>
  )
}
