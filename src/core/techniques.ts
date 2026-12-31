import type { ChartNote } from './types'

export const slideStarts = ['early', 'normal', 'late'] as const
export const slideCurves = ['linear', 'smooth'] as const
const starts = { early: 0.3, normal: 0.65, late: 0.85 }

export function slideStart(note: ChartNote) {
  return starts[note.slideStart ?? 'normal']
}

export function slideProgress(time: number, curve: ChartNote['slideCurve']) {
  const u = Math.max(0, Math.min(1, time))
  return curve === 'smooth' ? u * u * (3 - 2 * u) : u
}

export function withoutSlide(note: ChartNote) {
  const copy = { ...note }
  delete copy.slide
  delete copy.slideStart
  delete copy.slideCurve
  return copy
}

export const vibratoSpeeds = ['slow', 'normal', 'fast'] as const
export const vibratoDepths = ['light', 'medium', 'strong'] as const
const hz = { slow: 2, normal: 4, fast: 6 }
const cents = { light: 16, medium: 32, strong: 50 }

export function vibratoSettings(note: ChartNote) {
  return { hz: hz[note.vibratoSpeed ?? 'normal'], cents: cents[note.vibratoDepth ?? 'medium'] }
}

export const techniques = ['slide', 'vibrato', 'wah'] as const
export type Technique = typeof techniques[number]

export function canSlide(notes: ChartNote[], index: number) {
  const from = notes[index]
  const to = notes[index + 1]
  return !!from && !!to && from.midi !== to.midi
}

// A slide belongs to the departing note and always leads to its immediate neighbour.
export function cleanSlides(notes: ChartNote[]) {
  return notes.map((note, i) => {
    if (!note.slide || canSlide(notes, i)) return note
    return withoutSlide(note)
  })
}

export function toggleTechnique(notes: ChartNote[], index: number, technique: Technique) {
  if (!notes[index] || (technique === 'slide' && !canSlide(notes, index))) return notes
  let note = { ...notes[index] }
  if (note[technique]) {
    if (technique === 'slide') note = withoutSlide(note)
    else delete note[technique]
    if (technique === 'vibrato') {
      delete note.vibratoSpeed
      delete note.vibratoDepth
    }
  } else note[technique] = true
  const next = notes.slice()
  next[index] = note
  return next
}

function readChoice<T extends string>(value: unknown, options: readonly T[]): T {
  const option = options.find(item => item === value)
  if (!option) throw new Error('Invalid technique setting')
  return option
}

export function readTechniques(raw: Record<string, unknown>) {
  const flags: Partial<ChartNote> = {}
  for (const key of techniques) {
    if (raw[key] === true) flags[key] = true
    else if (raw[key] !== undefined && raw[key] !== false) throw new Error('Invalid technique')
  }
  if (flags.slide) {
    if (raw.slideStart !== undefined) flags.slideStart = readChoice(raw.slideStart, slideStarts)
    if (raw.slideCurve !== undefined) flags.slideCurve = readChoice(raw.slideCurve, slideCurves)
  }
  if (flags.vibrato) {
    if (raw.vibratoSpeed !== undefined) flags.vibratoSpeed = readChoice(raw.vibratoSpeed, vibratoSpeeds)
    if (raw.vibratoDepth !== undefined) flags.vibratoDepth = readChoice(raw.vibratoDepth, vibratoDepths)
  }
  return flags
}

// Hold the mouth open briefly between the squeeze and release.
export function wahOpening(progress: number) {
  const u = Math.max(0, Math.min(1, progress / 0.32, (1 - progress) / 0.32))
  return u * u * (3 - 2 * u)
}
