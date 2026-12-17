import type { Anchor } from './profile'

/**
 * String model of the stem: the ribbon acts like a string whose vibrating length
 * shrinks as the finger moves down, so semitones bunch up toward the high end.
 * Returns the position (0 = top, 1 = bottom) of the note `k` semitones above the
 * lowest note, for a stem spanning `span` semitones.
 *
 * f(x) = f_low * Lv / (Lv - x), with Lv chosen so that f(1) = f_high.
 */
export function stringModelPos(k: number, span: number): number {
  if (span <= 0) return 0
  const ratio = Math.pow(2, span / 12)
  const lv = ratio / (ratio - 1)
  return lv * (1 - Math.pow(2, -k / 12))
}

/** Anchors sorted by offset, one per offset (the last one wins). */
export function normalizeAnchors(anchors: Anchor[]): Anchor[] {
  const byOffset = new Map<number, Anchor>()
  for (const a of anchors) byOffset.set(a.offset, a)
  return [...byOffset.values()].sort((a, b) => a.offset - b.offset)
}

/**
 * Position of a note on the calibrated stem. The range ends are implicit anchors
 * (lowest note at the top of the ribbon, highest at the bottom) unless the user
 * moved them. Between anchors the string model's shape is stretched to pass
 * through them; beyond the ends, the nearest segment's stretch is extended.
 */
export function stemPosition(k: number, span: number, anchors: Anchor[]): number {
  const model = (x: number) => stringModelPos(x, span)
  const a = normalizeAnchors([{ offset: 0, pos: 0 }, { offset: span, pos: 1 }, ...anchors])
  if (a.length < 2) return model(k)

  let i = 0
  while (i < a.length - 2 && k > a[i + 1].offset) i++
  const m0 = model(a[i].offset)
  const m1 = model(a[i + 1].offset)
  const stretch = m1 === m0 ? 1 : (a[i + 1].pos - a[i].pos) / (m1 - m0)
  return a[i].pos + (model(k) - m0) * stretch
}
