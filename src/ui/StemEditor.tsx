import { useRef, useState } from 'react'
import { isSharp, noteColor, noteName, noteNameWithOctave, type NamingStyle } from '../core/pitch'
import type { Anchor } from '../core/profile'
import { normalizeAnchors, stemPosition } from '../core/stemModel'
import type { Range } from '../core/transpose'

interface Props {
  range: Range
  anchors: Anchor[]
  naming: NamingStyle
  /** Note being played (rounded midi), highlighted on the stem. */
  liveNote: number | null
  onChange?: (anchors: Anchor[]) => void
  /** A picture only (no dragging), e.g. next to the range fields. */
  readOnly?: boolean
  /** Offsets (from the lowest note) of a stretch to light on the stem. */
  highlight?: { from: number; to: number }
}

const W = 220
const H = 560
const PAD = 22
const STEM_X = 70
const STEM_W = 44
const LABEL_X = 26
/** Least vertical room between two plain text labels. */
const ROOM = 14
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`

/**
 * Vertical stem drawing for calibration: every natural note's line can be dragged;
 * dragging a line turns that note into an anchor. Lines cannot cross anchors.
 */
export function StemEditor({ range, anchors, naming, liveNote, onChange, readOnly = false, highlight }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const span = range.high - range.low
  const usable = H - PAD * 2
  const posOf = (offset: number) => stemPosition(offset, span, anchors)
  const yOf = (offset: number) => PAD + posOf(offset) * usable
  const anchorOffsets = new Set(anchors.map((a) => a.offset))

  function posFromEvent(e: React.PointerEvent) {
    const rect = svgRef.current!.getBoundingClientRect()
    const y = ((e.clientY - rect.top) / rect.height) * H
    return (y - PAD) / usable
  }

  function moveTo(offset: number, rawPos: number) {
    const others = normalizeAnchors(anchors).filter((a) => a.offset !== offset)
    // Neighbours include the range ends, which are implicit anchors.
    const belowOffset = Math.max(...others.filter((a) => a.offset < offset).map((a) => a.offset), offset > 0 ? 0 : -1)
    const aboveOffset = Math.min(...others.filter((a) => a.offset > offset).map((a) => a.offset), offset < span ? span : span + 1)
    const lo = belowOffset >= 0 ? posOf(belowOffset) + 0.004 : -0.05
    const hi = aboveOffset <= span ? posOf(aboveOffset) - 0.004 : 1.05
    const pos = Math.round(Math.max(lo, Math.min(hi, rawPos)) * 1000) / 1000
    onChange?.(normalizeAnchors([...others, { offset, pos }]))
  }

  const offsets: number[] = []
  for (let k = 0; k <= span; k++) offsets.push(k)
  const live = liveNote !== null ? liveNote - range.low : null

  // Labels: anchors and the live note always (as dots); then every C with its octave,
  // then the other natural notes where there is room. Sharps never get text.
  const label = new Map<number, 'dot' | 'c' | 'plain'>()
  const taken: number[] = []
  const fits = (y: number) => taken.every((t) => Math.abs(t - y) >= ROOM)
  for (const k of offsets) {
    if (anchorOffsets.has(k) || k === live) {
      label.set(k, 'dot')
      taken.push(yOf(k))
    }
  }
  for (const cFirst of [true, false]) {
    for (const k of offsets) {
      const midi = range.low + k
      if (label.has(k) || isSharp(midi)) continue
      const isC = ((midi % 12) + 12) % 12 === 0
      if (isC !== cFirst || !fits(yOf(k))) continue
      label.set(k, isC ? 'c' : 'plain')
      taken.push(yOf(k))
    }
  }

  return (
    <svg
      ref={svgRef}
      className="stem-editor"
      viewBox={`0 0 ${W} ${H}`}
      onPointerMove={(e) => dragging !== null && moveTo(dragging, posFromEvent(e))}
      onPointerUp={() => setDragging(null)}
      onPointerCancel={() => setDragging(null)}
    >
      <rect x={STEM_X - 6} y={4} width={STEM_W + 12} height={H - 8} rx={14} fill="var(--panel)" stroke="var(--line-strong)" />
      <rect x={STEM_X} y={10} width={STEM_W} height={H - 20} rx={STEM_W / 2} fill="#2f2f33" />
      {highlight && (
        <rect
          className="stem-highlight"
          x={STEM_X + 3}
          y={yOf(highlight.from) - 8}
          width={STEM_W - 6}
          height={yOf(highlight.to) - yOf(highlight.from) + 16}
          rx={(STEM_W - 6) / 2}
        />
      )}
      {offsets.map((k) => {
        const midi = range.low + k
        const sharp = isSharp(midi)
        const isAnchor = anchorOffsets.has(k)
        const y = yOf(k)
        if (sharp && !isAnchor && k !== live) return null
        const color = hex(noteColor(midi))
        return (
          <g
            key={k}
            className={readOnly ? undefined : 'stem-line'}
            onPointerDown={
              readOnly
                ? undefined
                : (e) => {
                    ;(e.target as Element).setPointerCapture?.(e.pointerId)
                    setDragging(k)
                    if (!isAnchor) moveTo(k, posOf(k))
                  }
            }
          >
            {/* Wide invisible hit area for fingers. */}
            {!readOnly && <rect x={0} y={y - 9} width={W} height={18} fill="transparent" />}
            <line x1={STEM_X + 6} x2={STEM_X + STEM_W - 6} y1={y} y2={y} stroke={color} strokeWidth={sharp ? 1.5 : 2.5} strokeDasharray={isAnchor ? undefined : '4 3'} />
            <line x1={STEM_X + STEM_W + 8} x2={W - 4} y1={y} y2={y} stroke={color} strokeOpacity={isAnchor ? 0.9 : 0.25} strokeWidth={isAnchor ? 2 : 1} />
            {label.get(k) === 'dot' && (
              <>
                <circle cx={LABEL_X} cy={y} r={isAnchor ? 13 : 12} fill={color} stroke={isAnchor ? 'var(--ink)' : 'none'} strokeWidth={2} />
                <text x={LABEL_X} y={y} dy="0.35em" textAnchor="middle" fontSize={sharp ? 8 : 9} fontWeight={700} fill="#fff">
                  {noteNameWithOctave(midi, naming)}
                </text>
              </>
            )}
            {(label.get(k) === 'c' || label.get(k) === 'plain') && (
              <text
                x={LABEL_X}
                y={y}
                dy="0.35em"
                textAnchor="middle"
                fontSize={11}
                fontWeight={label.get(k) === 'c' ? 700 : 400}
                fill={label.get(k) === 'c' ? 'var(--ink)' : 'var(--muted)'}
              >
                {label.get(k) === 'c' ? noteNameWithOctave(midi, naming) : noteName(midi, naming)}
              </text>
            )}
            {isAnchor && <circle cx={STEM_X + STEM_W / 2} cy={y} r={6} fill="#fff" stroke={color} strokeWidth={3} />}
          </g>
        )
      })}
      {live !== null && live >= 0 && live <= span && (
        <circle cx={STEM_X + STEM_W / 2} cy={yOf(live)} r={13} fill="none" stroke="#f3cd3f" strokeWidth={3} pointerEvents="none" />
      )}
    </svg>
  )
}
