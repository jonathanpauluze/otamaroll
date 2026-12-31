import { expect, it } from 'vitest'
import { blankChart, chartToJson, deleteNote, parseChartJson, replaceNote, rescaleBpm } from '../editor'
import { canSlide, toggleTechnique } from '../techniques'

const notes = [
  { time: 0, duration: 1, midi: 60 },
  { time: 1, duration: 1, midi: 64 },
]

it('keeps optional techniques when exporting, importing and changing tempo', () => {
  const chart = { ...blankChart('Test'), notes: [{ ...notes[0], slide: true, wah: true, vibrato: true }, notes[1]] }
  const restored = parseChartJson(chartToJson(chart))
  expect(restored).toEqual(chart)
  expect(rescaleBpm(restored, 50).notes[0]).toMatchObject({ slide: true, wah: true, vibrato: true })
})

it('combines independent marks without modifying the undo snapshot', () => {
  const first = toggleTechnique(notes, 0, 'wah')
  const both = toggleTechnique(first, 0, 'vibrato')
  expect(toggleTechnique(both, 0, 'vibrato')).toEqual(first)
  expect(toggleTechnique(first, 0, 'wah')).toEqual(notes)
  expect(first[0]).toHaveProperty('wah', true)
  expect(notes[0]).not.toHaveProperty('wah')
})

it('requires a different pitch after a slide', () => {
  expect(canSlide(notes, 1)).toBe(false)
  expect(toggleTechnique(notes, 1, 'slide')).toBe(notes)
  const marked = toggleTechnique(notes, 0, 'slide')
  expect(replaceNote(marked, 1, { ...notes[1], midi: 60 }).notes[0]).not.toHaveProperty('slide')
})

it('removes the connection when deleting its destination without changing the original', () => {
  const marked = toggleTechnique([...notes, { ...notes[1], time: 2 }], 0, 'slide')
  expect(deleteNote(marked, 1)[0]).not.toHaveProperty('slide')
  expect(marked[0].slide).toBe(true)
})

it('rejects invalid technique values in imported JSON', () => {
  expect(() => parseChartJson(JSON.stringify({ version: 1, notes: [{ ...notes[0], wah: 'yes' }] }))).toThrow()
})

it('preserves per-note vibrato options and clears them when vibrato is removed', () => {
  const chart = { ...blankChart('Test'), notes: [
    { ...notes[0], vibrato: true, vibratoSpeed: 'fast', vibratoDepth: 'light' } as const,
    { ...notes[1], vibrato: true },
  ] }
  const loaded = parseChartJson(chartToJson(chart))
  expect(loaded).toEqual(chart)
  expect(toggleTechnique(loaded.notes, 0, 'vibrato')[0]).toEqual(notes[0])
})

it('rejects unknown vibrato settings on import', () => {
  const bad = { ...notes[0], vibrato: true, vibratoSpeed: 'invalid' }
  expect(() => parseChartJson(JSON.stringify({ version: 1, notes: [bad] }))).toThrow()
})

it('keeps slide settings in JSON and clears them with the slide or destination', () => {
  const marked = [{ ...notes[0], slide: true, slideStart: 'late', slideCurve: 'smooth' } as const, notes[1]]
  const chart = { ...blankChart('Slide'), notes: marked }
  expect(parseChartJson(chartToJson(chart))).toEqual(chart)
  expect(toggleTechnique(marked, 0, 'slide')).toEqual(notes)
  expect(deleteNote(marked, 1)).toEqual([notes[0]])
  expect(replaceNote(marked, 1, { ...notes[1], midi: 60 }).notes[0]).toEqual(notes[0])
})

it('rejects unknown slide curves on import', () => {
  const bad = { ...notes[0], slide: true, slideCurve: 'invalid' }
  expect(() => parseChartJson(JSON.stringify({ version: 1, notes: [bad, notes[1]] }))).toThrow()
})

it('preserves wah settings in JSON and clears them when disabled', () => {
  const marked = { ...notes[0], wah: true, wahMotion: 'double', wahDepth: 'light' } as const
  const restored = parseChartJson(chartToJson({ ...blankChart('Test'), notes: [marked] }))
  expect(restored.notes[0]).toEqual(marked)
  expect(toggleTechnique(restored.notes, 0, 'wah')[0]).toEqual(notes[0])
})
