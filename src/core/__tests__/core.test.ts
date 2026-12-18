import { Midi } from '@tonejs/midi'
import { describe, expect, it } from 'vitest'
import { mirrorLayout } from '../layout'
import { comfortRange, factoryCalibration, factoryProfile, isCalibrated } from '../profile'
import { stemPosition, stringModelPos } from '../stemModel'
import { parseMidi, toMonophonic, trackToChart } from '../midiImport'
import { isSharp, noteColor, noteName, parseNote } from '../pitch'
import { autoFitShift } from '../transpose'

describe('pitch', () => {
  it('names and parses notes', () => {
    expect(noteName(60)).toBe('C')
    expect(noteName(61)).toBe('C#')
    expect(noteName(64, 'solfege')).toBe('Mi')
    expect(parseNote('G#3')).toBe(56)
    expect(parseNote('D6')).toBe(86)
  })
  it('colors sharps darker than the note below', () => {
    expect(isSharp(66)).toBe(true)
    expect(noteColor(66)).not.toBe(noteColor(65))
  })
})

describe('toMonophonic', () => {
  it('keeps the highest note of a chord and trims overlaps', () => {
    const { notes, droppedChordNotes } = toMonophonic([
      { midi: 60, time: 0, duration: 1 },
      { midi: 64, time: 0, duration: 1 },
      { midi: 67, time: 0.005, duration: 1 },
      { midi: 62, time: 0.5, duration: 1 },
    ])
    expect(droppedChordNotes).toBe(2)
    expect(notes.map((n) => n.midi)).toEqual([67, 62])
    expect(notes[0].duration).toBeCloseTo(0.5)
  })
})

describe('autoFitShift', () => {
  const range = { low: 56, high: 74 }
  const mk = (...m: number[]) => m.map((midi, i) => ({ midi, time: i, duration: 1 }))
  it('keeps a song that already fits', () => expect(autoFitShift(mk(60, 67), range)).toBe(0))
  it('prefers octave shifts', () => expect(autoFitShift(mk(84, 91), range)).toBe(-24))
  it('falls back to the smallest semitone shift', () => {
    // span 17 fits, but no octave shift does: 50..67 -> +6 needed
    expect(autoFitShift(mk(50, 67), range)).toBe(6)
  })
  it('uses an octave shift within the full stem before breaking the key', () => {
    // 67..86 (19 semitones) does not fit 53..71, but -12 fits the full range 53..88
    expect(autoFitShift(mk(67, 86), { low: 53, high: 71 }, { low: 53, high: 88 })).toBe(-12)
  })
  it('centers songs wider than the range', () => {
    const s = autoFitShift(mk(40, 80), range)
    expect(40 + s + 80 + s).toBe(56 + 74)
  })
})

describe('MIDI import', () => {
  it('lists tracks and converts the chosen one', () => {
    const midi = new Midi()
    midi.header.setTempo(90)
    const piano = midi.addTrack()
    piano.name = 'Piano'
    piano.addNote({ midi: 60, time: 0, duration: 0.5 })
    piano.addNote({ midi: 64, time: 0, duration: 0.5 })
    piano.addNote({ midi: 65, time: 0.5, duration: 0.5 })
    const bytes = midi.toArray()
    const parsed = parseMidi(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'song.mid')
    expect(parsed.tracks).toHaveLength(1)
    expect(parsed.tracks[0].chordNotes).toBe(1)
    const { chart, droppedChordNotes } = trackToChart(parsed, parsed.tracks[0].index)
    expect(droppedChordNotes).toBe(1)
    expect(chart.bpm).toBe(90)
    expect(chart.notes.map((n) => n.midi)).toEqual([64, 65])
  })
})

describe('string model and calibration', () => {
  it('spans the stem and bunches up toward the high end', () => {
    expect(stringModelPos(0, 30)).toBeCloseTo(0)
    expect(stringModelPos(30, 30)).toBeCloseTo(1)
    const first = stringModelPos(1, 30) - stringModelPos(0, 30)
    const last = stringModelPos(30, 30) - stringModelPos(29, 30)
    expect(last).toBeLessThan(first)
  })
  it('passes exactly through the anchors and stays monotonic', () => {
    const anchors = [
      { offset: 2, pos: 0.1 },
      { offset: 12, pos: 0.55 },
      { offset: 24, pos: 0.9 },
    ]
    for (const a of anchors) expect(stemPosition(a.offset, 30, anchors)).toBeCloseTo(a.pos)
    let prev = -Infinity
    for (let k = 0; k <= 30; k++) {
      const p = stemPosition(k, 30, anchors)
      expect(p).toBeGreaterThan(prev)
      prev = p
    }
  })
  it('keeps the range ends fixed when a single note is moved', () => {
    const anchors = [{ offset: 6, pos: 0.47 }]
    expect(stemPosition(0, 30, anchors)).toBeCloseTo(0)
    expect(stemPosition(30, 30, anchors)).toBeCloseTo(1)
    expect(stemPosition(6, 30, anchors)).toBeCloseTo(0.47)
  })
  it('is the pure string model without anchors', () => {
    expect(stemPosition(10, 30, [])).toBeCloseTo(stringModelPos(10, 30))
  })
})

describe('mirrorLayout (calibrated)', () => {
  const stem = { low: 53, high: 88 }
  it('mirrors the whole stem and follows it: higher semitones are tighter', () => {
    const L = mirrorLayout({ low: 67, high: 86 }, stem, [], 0, 600)
    // The whole stem is framed, not just the song.
    expect(L.yFor(53)).toBeGreaterThan(0)
    expect(L.yFor(53)).toBeLessThan(L.yFor(67))
    expect(L.yFor(88)).toBeLessThan(600)
    expect(L.yFor(86)).toBeLessThan(L.yFor(88))
    expect(L.yFor(86) - L.yFor(85)).toBeLessThan(L.yFor(68) - L.yFor(67))
    expect(L.inRange(50)).toBe(false)
    expect(L.inRange(70)).toBe(true)
  })
  it('widens the frame when the song goes past the stem', () => {
    const L = mirrorLayout({ low: 48, high: 60 }, stem, [], 0, 600)
    expect(L.yFor(48)).toBeGreaterThan(0)
    expect(L.yFor(88)).toBeLessThan(600)
    expect(L.inRange(48)).toBe(false)
  })
  it('gives used sharps their own line', () => {
    const L = mirrorLayout({ low: 61, high: 64 }, stem, [], 0, 600, new Set([61, 64]))
    expect(L.lines).toEqual([{ midi: 61, sharp: true }, { midi: 64, sharp: false }])
  })
})

describe('profiles', () => {
  it('resets a calibration to its model factory values, keeping name and switch', () => {
    const p = { ...factoryProfile('deluxe'), id: 'x', name: 'Meu', switch: 'high' as const, anchors: [{ offset: 5, pos: 0.4 }] }
    expect(isCalibrated(p)).toBe(true)
    const r = factoryCalibration(p)
    expect(isCalibrated(r)).toBe(false)
    expect(r).toMatchObject({ id: 'x', name: 'Meu', switch: 'high', anchors: [] })
    expect(r.ranges).toEqual(factoryProfile('deluxe').ranges)
  })

  it('factory profiles have the estimated MID ranges and comfort range', () => {
    const std = factoryProfile('standard')
    expect(std.ranges.mid).toEqual({ low: parseNote('F3'), high: parseNote('A5') })
    expect(comfortRange(std)).toEqual({ low: 53, high: 71 })
    expect(factoryProfile('deluxe').ranges.mid).toEqual({ low: parseNote('F3'), high: parseNote('E6') })
  })
})
