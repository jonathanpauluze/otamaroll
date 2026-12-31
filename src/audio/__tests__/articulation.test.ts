import { expect, it } from 'vitest'
import { articulation, schedulePitch, scheduleWah } from '../articulation'

const note = { time: 1, midi: 60, duration: 1 }
function automation() {
  const events: number[][] = []
  const add = (value: number, time: number) => events.push([value, time])
  return { events, setValueAtTime: add, linearRampToValueAtTime: add }
}

it('does not add a pitch effect to unmarked notes', () => {
  expect(articulation(note, undefined, 1)).toBeUndefined()
})

it.each([7, -5])('slides by %i semitones across a gap at half speed', interval => {
  const fx = articulation({ ...note, slide: true }, { ...note, time: 2.5, midi: 60 + interval }, 0.5)!
  const pitch = automation()
  schedulePitch(pitch, fx, 4, 3)
  expect(pitch.events).toEqual([[0, 5.3], [interval * 100, 7]])
})

it('ends vibrato before gliding and stops at the loop boundary', () => {
  const fx = articulation({ ...note, slide: true, vibrato: true }, { ...note, time: 2, midi: 72 }, 1)!
  const pitch = automation()
  schedulePitch(pitch, fx, 0, 0.825)
  expect(pitch.events.some(([v]) => v < 0)).toBe(true)
  expect(pitch.events.at(-2)).toEqual([0, 0.65])
  expect(pitch.events.at(-1)![0]).toBeCloseTo(600)
  expect(pitch.events.at(-1)![1]).toBe(0.825)
})

it('oscillates around the target with a neutral ending', () => {
  const pitch = automation()
  schedulePitch(pitch, articulation({ ...note, vibrato: true }, undefined, 1)!, 0, 1)
  const values = pitch.events.map(([v]) => v)
  expect(Math.min(...values)).toBe(-32)
  expect(Math.max(...values)).toBe(32)
  expect(pitch.events.at(-1)).toEqual([0, 1])
})

it('opens the wah at the midpoint and closes it by the end', () => {
  const filter = automation()
  scheduleWah(filter, 440, 1, 0.5)
  const [start, peak, end] = filter.events
  expect(peak[0]).toBeGreaterThan(start[0])
  expect(peak[1]).toBe(1.25)
  expect(end).toEqual([start[0], 1.5])
})
