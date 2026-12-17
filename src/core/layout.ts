import { isSharp } from './pitch'
import { stemPosition } from './stemModel'
import type { Anchor } from './profile'
import type { Range } from './transpose'

export type ViewMode = 'classic' | 'mirror'

export interface StaffLine {
  midi: number
  sharp: boolean
}

/** Vertical mapping of pitches, shared by both view modes. */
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
  /** Whether a note can be played on the instrument (mirror mode only checks this). */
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
 * "Classic" layout (as in the reference videos): equal spacing per semitone,
 * low notes on top, high notes at the bottom, framed to the song's range.
 * Lines exist only for natural notes; sharps sit between them.
 */
export function classicLayout(
  songRange: Range,
  areaTop: number,
  areaHeight: number,
  used: Set<number> | null = null,
): PitchLayout {
  const { top, bottom } = frameRange(songRange)

  const span = bottom - top
  // Leave one semitone of margin above and below for note pills.
  const semitonePx = areaHeight / (span + 2)
  const originY = areaTop + semitonePx
  const yFor = (midi: number) => originY + (midi - top) * semitonePx

  const lines: StaffLine[] = []
  for (let m = top; m <= bottom; m++) {
    if (isSharp(m)) continue
    if (used && !used.has(m)) continue
    lines.push({ midi: m, sharp: false })
  }
  return {
    yFor,
    lines,
    top: yFor(top) - semitonePx * 0.6,
    bottom: yFor(bottom) + semitonePx * 0.6,
    stemTop: yFor(top) - semitonePx * 1.2,
    stemBottom: yFor(bottom) + semitonePx * 1.2,
    pillH: clamp(semitonePx * 1.5, 18, 44),
    minGap: minGap(lines, yFor, semitonePx * 2),
    inRange: () => true,
  }
}

/**
 * "Calibrated" layout: spacing follows the real (calibrated) stem, so high notes
 * sit closer together, but framed to the song's range like the classic view,
 * so the song fills the screen. Without `used`, natural notes get lines; with it,
 * only the song's notes do (sharps included, as spacing is no longer even).
 */
export function mirrorLayout(
  songRange: Range,
  stemRange: Range,
  anchors: Anchor[],
  areaTop: number,
  areaHeight: number,
  used: Set<number> | null = null,
): PitchLayout {
  const { top, bottom } = frameRange(songRange)
  const span = stemRange.high - stemRange.low
  const pos = (midi: number) => stemPosition(midi - stemRange.low, span, anchors)
  // Three quarters of a semitone of margin around the framed range, measured on the stem.
  const p0 = pos(top - 0.75)
  const p1 = pos(bottom + 0.75)
  const scale = areaHeight / Math.max(p1 - p0, 1e-6)
  const yFor = (midi: number) => areaTop + (pos(midi) - p0) * scale

  const lines: StaffLine[] = []
  for (let m = top; m <= bottom; m++) {
    const sharp = isSharp(m)
    if (used ? !used.has(m) : sharp) continue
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
    inRange: (m) => m >= stemRange.low && m <= stemRange.high,
  }
}
