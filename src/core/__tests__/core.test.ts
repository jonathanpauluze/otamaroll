import { Midi } from '@tonejs/midi'
import { describe, expect, it } from 'vitest'
import { classicLayout, naturalLines, yForMidi } from '../layout'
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
  it('centers songs wider than the range', () => {
    const s = autoFitShift(mk(40, 80), range)
    expect(40 + s + 80 + s).toBe(56 + 74)
  })
})

describe('classicLayout', () => {
  it('frames on natural notes, low on top, equal spacing', () => {
    const L = classicLayout({ low: 61, high: 66 }, 0, 400)
    expect(isSharp(L.top)).toBe(false)
    expect(isSharp(L.bottom)).toBe(false)
    expect(L.top).toBeLessThanOrEqual(61)
    expect(L.bottom).toBeGreaterThanOrEqual(66)
    expect(yForMidi(L, 62) - yForMidi(L, 60)).toBeCloseTo(2 * (yForMidi(L, 61) - yForMidi(L, 60)))
    expect(yForMidi(L, 70)).toBeGreaterThan(yForMidi(L, 60))
    expect(naturalLines(L).every((m) => !isSharp(m))).toBe(true)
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
