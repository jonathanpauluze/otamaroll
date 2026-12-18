import { describe, expect, it } from 'vitest'
import { SONGS, melodyBeats, parseMelody, songChart } from '../songs'

describe('built-in songs', () => {
  for (const song of SONGS) {
    it(`${song.id}: every bar adds up to the time signature`, () => {
      const [num, den] = song.timeSignature
      const perBar = num * (4 / den)
      const bars = song.melody.split('|').map((b) => b.trim()).filter(Boolean)
      bars.forEach((bar) => expect(melodyBeats(bar)).toBeCloseTo(perBar, 6))
      const chart = songChart(song, 'pt-BR')
      expect(chart.notes.length).toBeGreaterThan(10)
      // Monophonic and in order.
      chart.notes.forEach((n, i) => i > 0 && expect(n.time).toBeGreaterThanOrEqual(chart.notes[i - 1].time + chart.notes[i - 1].duration))
    })
  }
  it('reads rests and lengths', () => {
    const notes = parseMelody('r:2 C4:.5 D4', 120)
    expect(notes.map((n) => n.midi)).toEqual([60, 62])
    expect(notes[0].time).toBeCloseTo(1)
    expect(notes[1].time).toBeCloseTo(1.25)
    expect(() => parseMelody('X9', 120)).toThrow()
  })
})
