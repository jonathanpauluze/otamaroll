import { useRef, type PointerEvent } from 'react'
import { Repeat, X } from 'lucide-react'
import { moveEdge, selectSpan, type Edge, type Selection } from '../core/loopSelection'
import { t } from '../i18n'
import { cancelSelection, playSelection, useLoopEditor } from '../state/loopEditor'
import { formatTime } from './usePlayback'

const stamp = (time: number) => formatTime(time) + '.' + Math.floor(time * 10) % 10

interface Drag {
  pointer: number
  from: number
  clientX: number
  edge?: Edge
  previous: Selection
  viewTime: number
}

/** Shared pointer and keyboard handling for the zoomed railway and the full song. */
export function LoopSurface({ origin = 0, zoom }: { origin?: number; zoom?: number }) {
  const draft = useLoopEditor(s => s.draft)
  const drag = useRef<Drag | null>(null)
  if (!draft) return null
  const { range, spans, viewTime } = draft
  const duration = spans[spans.length - 1].b
  const cssX = (time: number) => zoom ? (time - viewTime) * zoom + 'px' : 100 * time / duration + '%'
  function read(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
    return zoom ? viewTime + x / zoom : duration * x / rect.width
  }

  function update(next: Selection, anchor: number) {
    const current = useLoopEditor.getState().draft
    if (!current) return
    const start = zoom ? viewTime : Math.max(0, anchor - (anchor >= next.b ? 1.2 : 0.35))
    useLoopEditor.setState({ draft: { ...current, range: next, viewTime: start } })
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const time = read(e)
    // Grips sit beside their boundaries. Use travel, not the absolute finger
    // position, so grabbing the outside of a handle doesn't skip several notes.
    const scale = zoom ?? e.currentTarget.getBoundingClientRect().width / duration
    const next = d.edge
      ? moveEdge(spans, d.previous, d.edge, d.previous[d.edge] + (e.clientX - d.clientX) / scale)
      : selectSpan(spans, d.from, time)
    update(next, d.edge ? next[d.edge] : next.a)
  }

  return (
    <div className={zoom ? 'loop-surface on-track' : 'loop-surface on-timeline'} style={{ left: origin }}
      onPointerDown={e => {
        if (e.button !== 0 || drag.current) return
        const edge = (e.target as HTMLElement).closest<HTMLElement>('[data-edge]')?.dataset.edge as Edge | undefined
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { pointer: e.pointerId, clientX: e.clientX, from: read(e), edge, previous: range, viewTime }
        if (!edge) move(e)
      }}
      onPointerMove={move}
      onPointerUp={e => {
        if (drag.current?.pointer === e.pointerId) drag.current = null
      }}
      onPointerCancel={e => {
        const d = drag.current
        if (d?.pointer !== e.pointerId) return
        useLoopEditor.setState({ draft: { ...draft, range: d.previous, viewTime: d.viewTime } })
        drag.current = null
      }}>
      {!zoom && <div className="selection-fill" style={{ left: cssX(range.a), right: cssX(duration - range.b) }} />}
      {(['a', 'b'] as const).map(edge => (
        <div key={edge} className="loop-grip" data-edge={edge} style={{ left: cssX(range[edge]) }}
          role={zoom ? undefined : 'slider'} tabIndex={zoom ? undefined : 0}
          aria-label={edge === 'a' ? t.loopA : t.loopB}
          aria-valuemin={0} aria-valuemax={duration} aria-valuenow={range[edge]} aria-valuetext={stamp(range[edge])}
          onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            const choices = spans.map(s => s[edge]).filter(v => edge === 'a' ? v < range.b : v > range.a)
            const value = e.key === 'Home' ? choices[0] : e.key === 'End' ? choices.at(-1)
              : e.key === 'ArrowLeft' ? choices.reverse().find(v => v < range[edge]) : choices.find(v => v > range[edge])
            if (value !== undefined) update({ ...range, [edge]: value }, value)
          }}>
          <b>{edge.toUpperCase()}</b>
        </div>
      ))}
    </div>
  )
}

export function LoopBar() {
  const draft = useLoopEditor(s => s.draft)
  if (!draft) return null
  return (
    <div className="controls loop-bar">
      <button className="icon" aria-label={t.cancel} onClick={cancelSelection}><X size={18} /></button>
      <div className="loop-overview">
        <div className="loop-times"><span>{stamp(draft.range.a)}</span><span>{stamp(draft.range.b)}</span></div>
        <LoopSurface />
      </div>
      <button className="primary" onClick={() => playSelection(draft.range)} aria-label={t.playLoop}>
        <Repeat size={18} /><span className="only-wide">{t.playLoop}</span>
      </button>
    </div>
  )
}
