import { describe, expect, it } from 'vitest'
import {
  History,
  addNote,
  blankChart,
  chartToJson,
  deleteNote,
  gridStep,
  normalizeNotes,
  parseChartJson,
  replaceNote,
  rescaleBpm,
  snapFloor,
  snapRound,
} from '../editor'

const n = (midi: number, time: number, duration: number) => ({ midi, time, duration })

describe('grid', () => {
  it('sizes cells from the BPM (quarter-note beats)', () => {
    expect(gridStep(120, 4)).toBeCloseTo(0.5)
    expect(gridStep(120, 8)).toBeCloseTo(0.25)
    expect(gridStep(120, 16)).toBeCloseTo(0.125)
  })
  it('snaps to the cell clicked or the nearest line', () => {
    expect(snapFloor(0.74, 0.25)).toBeCloseTo(0.5)
    expect(snapFloor(0.75, 0.25)).toBeCloseTo(0.75)
    expect(snapRound(0.62, 0.25)).toBeCloseTo(0.5)
    expect(snapRound(0.63, 0.25)).toBeCloseTo(0.75)
    expect(snapFloor(-1, 0.25)).toBe(0)
  })
})

describe('monophonic editing', () => {
  it('adds a note in order', () => {
    const r = addNote([n(60, 0, 0.5), n(64, 1, 0.5)], n(62, 0.5, 0.5))
    expect(r.notes.map((x) => x.midi)).toEqual([60, 62, 64])
    expect(r.index).toBe(1)
  })
  it('a new note trims the one it starts inside and removes the ones it covers', () => {
    const r = addNote([n(60, 0, 1), n(62, 1, 0.25), n(64, 1.5, 1)], n(67, 0.5, 1))
    expect(r.notes).toEqual([n(60, 0, 0.5), n(67, 0.5, 1), n(64, 1.5, 1)])
  })
  it('moving a note keeps it and resolves overlaps', () => {
    const notes = [n(60, 0, 0.5), n(62, 0.5, 0.5), n(64, 1, 0.5)]
    const r = replaceNote(notes, 2, n(65, 0.25, 0.5))
    expect(r.notes).toEqual([n(60, 0, 0.25), n(65, 0.25, 0.5)])
    expect(r.index).toBe(1)
  })
  it('deletes and normalizes overlapping imported data', () => {
    expect(deleteNote([n(60, 0, 1), n(62, 1, 1)], 0)).toEqual([n(62, 1, 1)])
    expect(normalizeNotes([n(62, 0.5, 1), n(60, 0, 1)]).notes).toEqual([n(60, 0, 0.5), n(62, 0.5, 1)])
  })
})

describe('chart edits', () => {
  it('changing BPM keeps notes on their beats', () => {
    const c = { ...blankChart('x', 120), notes: [n(60, 1, 0.5)] }
    const r = rescaleBpm(c, 60)
    expect(r.bpm).toBe(60)
    expect(r.notes[0]).toEqual(n(60, 2, 1))
  })
  it('round-trips through JSON and rejects other files', () => {
    const c = { ...blankChart('Minha música', 90), artist: 'Eu', notes: [n(60, 0, 0.333333333), n(62, 0.5, 0.5)] }
    const back = parseChartJson(chartToJson(c))
    expect(back.title).toBe('Minha música')
    expect(back.artist).toBe('Eu')
    expect(back.bpm).toBe(90)
    expect(back.notes[0].duration).toBeCloseTo(0.3333, 4)
    expect(() => parseChartJson('{"foo":1}')).toThrow()
    expect(() => parseChartJson('not json')).toThrow()
    expect(() => parseChartJson('{"version":1,"notes":[{"midi":"x"}]}')).toThrow()
  })
})

describe('History', () => {
  it('undoes and redoes', () => {
    const h = new History()
    const a = blankChart('a')
    const b = blankChart('b')
    const c = blankChart('c')
    h.push(a)
    h.push(b)
    expect(h.undo(c)).toBe(b)
    expect(h.undo(b)).toBe(a)
    expect(h.undo(a)).toBeNull()
    expect(h.redo(a)).toBe(b)
    h.push(b)
    expect(h.canRedo).toBe(false)
  })
})
