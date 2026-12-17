import type { ChartNote } from './types'

export interface Range {
  low: number
  high: number
}

export function noteRange(notes: ChartNote[]): Range | null {
  if (notes.length === 0) return null
  let low = Infinity
  let high = -Infinity
  for (const n of notes) {
    if (n.midi < low) low = n.midi
    if (n.midi > high) high = n.midi
  }
  return { low, high }
}

/**
 * Semitone shift that best fits the song in the target (comfortable) range.
 * Prefers whole octaves (keeps the key). When no octave shift fits the comfortable
 * range but one fits the instrument's `full` range, uses the octave shift that
 * stays closest to the comfortable range. Otherwise falls back to the smallest
 * semitone shift that fits, or centers songs wider than the range.
 */
export function autoFitShift(notes: ChartNote[], target: Range, full?: Range): number {
  const r = noteRange(notes)
  if (!r) return 0
  const span = r.high - r.low
  const targetSpan = target.high - target.low

  const overflow = (shift: number) =>
    Math.max(0, target.low - (r.low + shift)) + Math.max(0, r.high + shift - target.high)

  let best = 0
  let bestOverflow = overflow(0)
  for (let oct = -4; oct <= 4; oct++) {
    const s = oct * 12
    const o = overflow(s)
    if (o < bestOverflow || (o === bestOverflow && Math.abs(s) < Math.abs(best))) {
      best = s
      bestOverflow = o
    }
  }
  if (bestOverflow === 0) return best

  if (full) {
    let fullBest: number | null = null
    for (let oct = -4; oct <= 4; oct++) {
      const s = oct * 12
      if (r.low + s < full.low || r.high + s > full.high) continue
      if (fullBest === null || overflow(s) < overflow(fullBest)) fullBest = s
    }
    if (fullBest !== null) return fullBest
  }

  if (span <= targetSpan) {
    // Fits with a non-octave shift: the shift closest to zero that brings it fully inside.
    const minShift = target.low - r.low
    const maxShift = target.high - r.high
    return Math.min(Math.max(0, minShift), maxShift)
  }
  // Wider than the range: center it.
  return Math.round((target.low + target.high) / 2 - (r.low + r.high) / 2)
}
