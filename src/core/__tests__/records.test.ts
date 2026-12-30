import { describe, expect, it } from 'vitest'
import { addAttempt, countsForRecord, songKey, type Attempt } from '../records'

const notes = [
  { midi: 64, time: 0, duration: 0.5 },
  { midi: 67, time: 0.5, duration: 0.5 },
]
const at = (score: number): Attempt => ({ score, percent: 80, stars: 2, at: score })

describe('records', () => {
  it('keys a song by its notes, so an edit starts a new record', () => {
    expect(songKey(notes)).toBe(songKey(notes.map((n) => ({ ...n }))))
    expect(songKey(notes)).not.toBe(songKey([...notes, { midi: 60, time: 1, duration: 0.5 }]))
    expect(songKey(notes)).not.toBe(songKey([{ ...notes[0], midi: 65 }, notes[1]]))
  })

  it('keeps the best score and the most recent attempts first', () => {
    let r = addAttempt({}, 'k', at(500))
    expect(r.isBest).toBe(true)
    r = addAttempt(r.records, 'k', at(300))
    expect(r.isBest).toBe(false)
    expect(r.records.k.best.score).toBe(500)
    r = addAttempt(r.records, 'k', at(900))
    expect(r.isBest).toBe(true)
    expect(r.records.k.recent.map((a) => a.score)).toEqual([900, 300, 500])
  })

  it('keeps only the last 10 attempts', () => {
    let records = {}
    for (let i = 0; i < 15; i++) records = addAttempt(records, 'k', at(i)).records
    expect(addAttempt(records, 'k', at(99)).records.k.recent).toHaveLength(10)
  })

  it('counts only runs over (nearly) the whole song', () => {
    expect(countsForRecord(9, 10)).toBe(true)
    expect(countsForRecord(5, 10)).toBe(false)
    expect(countsForRecord(0, 0)).toBe(false)
  })
})
