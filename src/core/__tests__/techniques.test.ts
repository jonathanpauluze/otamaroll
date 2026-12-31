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
