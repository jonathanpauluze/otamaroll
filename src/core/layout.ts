import { isSharp } from './pitch'
import { stemPosition } from './stemModel'
import type { Anchor } from './profile'
import type { Range } from './transpose'

export interface StaffLine {
  midi: number
  sharp: boolean
}

/** Vertical mapping of pitches on the railway. */
export interface PitchLayout {
  yFor: (midi: number) => number
  lines: StaffLine[]
  /** Vertical extent of the staff (for bar lines and shading). */
  top: number
  bottom: number
  /** Vertical extent of the drawn stem. */
  stemTop: number
  stemBottom: number
  pillH: number
  /** Smallest distance between two visible lines (sizes the labels). */
  minGap: number
  /** Lowest and highest framed pitch. */
  low: number
  high: number
  /** Whether a note can be played on the instrument. */
  inRange: (midi: number) => boolean
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function minGap(lines: StaffLine[], yFor: (m: number) => number, fallback: number) {
  let gap = Infinity
  for (let i = 1; i < lines.length; i++) gap = Math.min(gap, Math.abs(yFor(lines[i].midi) - yFor(lines[i - 1].midi)))
  return Number.isFinite(gap) ? gap : fallback
}

/** Song range widened to natural notes and to at least a few lines. */
export function frameRange(songRange: Range): { top: number; bottom: number } {
  let top = songRange.low
  let bottom = songRange.high
  while (isSharp(top)) top--
  while (isSharp(bottom)) bottom++
  // At least a handful of lines so a 1-note song still looks like a staff.
  while (bottom - top < 4) {
    bottom++
    if (bottom - top < 4) top--
  }
  while (isSharp(top)) top--
  while (isSharp(bottom)) bottom++
  return { top, bottom }
}

/**
 * "Calibrated" layout: a mirror of the whole calibrated stem, so each height on
 * screen is where the finger goes (high notes sit closer together). The frame is
 * the stem's range, widened only if the song goes past it. Without `used`, natural
 * notes get lines; with a set, only the song's notes do (sharps included, as spacing
 * is no longer even); with 'all', every semitone does (editor).
 */
export function mirrorLayout(
  songRange: Range,
  stemRange: Range,
  anchors: Anchor[],
  areaTop: number,
  areaHeight: number,
  used: Set<number> | 'all' | null = null,
): PitchLayout {
  const song = frameRange(songRange)
  const top = Math.min(song.top, stemRange.low)
  const bottom = Math.max(song.bottom, stemRange.high)
  const span = stemRange.high - stemRange.low
  const pos = (midi: number) => stemPosition(midi - stemRange.low, span, anchors)
  // Three quarters of a semitone of margin around the frame, measured on the stem.
  const p0 = pos(top - 0.75)
  const p1 = pos(bottom + 0.75)
  const scale = areaHeight / Math.max(p1 - p0, 1e-6)
  const yFor = (midi: number) => areaTop + (pos(midi) - p0) * scale

  const lines: StaffLine[] = []
  for (let m = top; m <= bottom; m++) {
    const sharp = isSharp(m)
    if (used === 'all' ? false : used ? !used.has(m) : sharp) continue
    lines.push({ midi: m, sharp })
  }
  // Pills sized by the tightest semitone in view (the high end).
  const tightest = yFor(bottom) - yFor(bottom - 1)
  return {
    yFor,
    lines,
    top: yFor(top) - tightest * 0.8,
    bottom: yFor(bottom) + tightest * 0.8,
    stemTop: yFor(top) - tightest * 1.4,
    stemBottom: yFor(bottom) + tightest * 1.4,
    pillH: clamp(tightest * 1.5, 16, 44),
    minGap: minGap(lines, yFor, tightest * 2),
    low: top,
    high: bottom,
    inRange: (m) => m >= stemRange.low && m <= stemRange.high,
  }
}

/** Pitch whose line is nearest to `y` (the layout is monotonic: lower pitch, higher on screen). */
export function midiAtY(L: PitchLayout, y: number): number {
  let best = L.low
  let bestD = Infinity
  for (let m = L.low - 6; m <= L.high + 6; m++) {
    const d = Math.abs(L.yFor(m) - y)
    if (d < bestD) {
      bestD = d
      best = m
    }
  }
  return best
}
