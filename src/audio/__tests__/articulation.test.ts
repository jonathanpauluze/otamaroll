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

it('holds both wah bands open and closes them by the end', () => {
  const body = automation()
  const edge = automation()
  scheduleWah(body, edge, 1, 0.5, 0.5)
  for (const band of [body, edge]) {
    expect(band.events[12]).toEqual([0, 1.25])
    expect(band.events[9][0]).toBe(0)
    expect(band.events[24]).toEqual([band.events[0][0], 1.5])
  }
  expect(edge.events[0][0]).toBeLessThan(body.events[0][0])
})

it('keeps the wah open when a loop cuts the note in half', () => {
  const body = automation()
  scheduleWah(body, automation(), 0, 1, 0.5)
  expect(body.events.at(-1)).toEqual([0, 0.5])
})

it.each([
  ['slow', 'light', 2, 16],
  ['normal', 'medium', 4, 32],
  ['fast', 'strong', 6, 50],
] as const)('plays %s vibrato with %s depth at half tempo', (vibratoSpeed, vibratoDepth, cycles, depth) => {
  const fx = articulation({ ...note, vibrato: true, vibratoSpeed, vibratoDepth }, undefined, 0.5)!
  const pitch = automation()
  schedulePitch(pitch, fx, 0, 2)
  const values = pitch.events.map(([value]) => value)
  expect(Math.max(...values)).toBe(depth)
  expect(Math.min(...values)).toBe(-depth)
  expect(values.filter(value => value === depth)).toHaveLength(cycles)
  expect(pitch.events.at(-1)).toEqual([0, 2])
})

it.each([['early', 0.3], ['normal', 0.65], ['late', 0.85]] as const)(
  'starts a %s slide at the chosen fraction of the note', (slideStart, fraction) => {
    const fx = articulation({ ...note, slide: true, slideStart }, { ...note, time: 2, midi: 67 }, 0.5)!
    expect(fx.slide?.start).toBeCloseTo(2 * fraction)
  },
)

it.each([12, -12])('eases into and out of a smooth %i semitone slide', interval => {
  const fx = articulation({ ...note, slide: true, slideCurve: 'smooth' }, { ...note, time: 2, midi: 60 + interval }, 1)!
  const pitch = automation()
  schedulePitch(pitch, fx, 0, 1)
  const cents = interval * 100
  expect(pitch.events[8][0]).toBeCloseTo(cents * 0.15625)
  expect(pitch.events[16][0]).toBeCloseTo(cents / 2)
  expect(pitch.events[24][0]).toBeCloseTo(cents * 0.84375)
  expect(pitch.events.at(-1)).toEqual([cents, 1])
  const clipped = automation()
  schedulePitch(clipped, fx, 0, 0.65 + 0.35 / 4)
  expect(clipped.events.at(-1)![0]).toBeCloseTo(cents * 0.15625)
})

it.each([['double', 2], ['triple', 3]] as const)('repeats a %s wah at the selected depth', (wahMotion, count) => {
  const fx = articulation({ ...note, wah: true, wahMotion, wahDepth: 'light' }, undefined, 1)!
  const body = automation()
  scheduleWah(body, automation(), 0, 1, 1, fx.wah)
  for (let i = 0; i < count; i++) {
    expect(body.events[24 * i + 12][0]).toBeCloseTo(-6)
    expect(body.events[24 * i + 24][0]).toBeCloseTo(-10)
  }
})

it('holds an open mouth throughout a note', () => {
  const body = automation()
  scheduleWah(body, automation(), 0, 1, 1, { wahMotion: 'open', wahDepth: 'medium' })
  expect(body.events).toHaveLength(1)
  expect(body.events[0][0]).toBeCloseTo(-3)
})
