import type { ChartNote } from './types'

export const SLIDE_START = 0.65
export const VIBRATO_HZ = 4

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
    const copy = { ...note }
    delete copy.slide
    return copy
  })
}

export function toggleTechnique(notes: ChartNote[], index: number, technique: Technique) {
  if (!notes[index] || (technique === 'slide' && !canSlide(notes, index))) return notes
  const note = { ...notes[index] }
  if (note[technique]) delete note[technique]
  else note[technique] = true
  const next = notes.slice()
  next[index] = note
  return next
}

export function readTechniques(raw: Record<string, unknown>) {
  const flags: Partial<Record<Technique, true>> = {}
  for (const key of techniques) {
    if (raw[key] === true) flags[key] = true
    else if (raw[key] !== undefined && raw[key] !== false) throw new Error('Invalid technique')
  }
  return flags
}
