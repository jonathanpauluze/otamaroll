import { isSharp } from './pitch'
import type { Range } from './transpose'

/**
 * "Classic" layout (as in the reference videos): equal spacing per semitone,
 * low notes on top, high notes at the bottom, framed to the song's range.
 * Lines exist only for natural notes; sharps sit between them.
 */
export interface ClassicLayout {
  /** Lowest / highest midi shown (always natural notes). */
  top: number
  bottom: number
  semitonePx: number
  /** y of the `top` note. */
  originY: number
}

export function classicLayout(range: Range, areaTop: number, areaHeight: number): ClassicLayout {
  let top = range.low
  let bottom = range.high
  // Frame on natural notes so the outer lines always exist.
  while (isSharp(top)) top--
  while (isSharp(bottom)) bottom++
  // At least a handful of lines so a 1-note song still looks like a staff.
  while (bottom - top < 4) {
    bottom++
    if (bottom - top < 4) top--
  }
  while (isSharp(top)) top--
  while (isSharp(bottom)) bottom++

  const span = bottom - top
  // Leave half a "line" of margin above and below for note pills.
  const semitonePx = areaHeight / (span + 2)
  return { top, bottom, semitonePx, originY: areaTop + semitonePx }
}

export function yForMidi(layout: ClassicLayout, midi: number): number {
  return layout.originY + (midi - layout.top) * layout.semitonePx
}

export function naturalLines(layout: ClassicLayout): number[] {
  const out: number[] = []
  for (let m = layout.top; m <= layout.bottom; m++) if (!isSharp(m)) out.push(m)
  return out
}
