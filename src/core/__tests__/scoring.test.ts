import { describe, expect, it } from 'vitest'
import { COMBO_STEP, MAX_MULTIPLIER, Scorer, hitPoints, multiplierFor, pitchDistance, pitchMatches, starsFor, DEFAULT_SCORE_SETTINGS as S } from '../scoring'

const notes = [
  { midi: 64, time: 1, duration: 0.5 },
  { midi: 67, time: 2, duration: 0.5 },
  { midi: 60, time: 3, duration: 0.05 },
]

/** Feeds `detected` from song time a to b at 1x, in 10 ms steps. */
function feed(s: Scorer, a: number, b: number, detected: number | null, rate = 1) {
  for (let t = a; t < b; t += 0.01 * rate) s.update(t, detected, 0.01, rate)
}

describe('pitch matching', () => {
  it.each([15, 40, 65, 100])('includes both edges of a ±%i cent tolerance', toleranceCents => {
    for (const sign of [-1, 1]) {
      const settings = { ...S, toleranceCents }
      const edge = 64 + sign * toleranceCents / 100
      expect(pitchMatches(edge, 64, settings)).toBe(true)
      expect(pitchMatches(edge + sign * 0.001, 64, settings)).toBe(false)
    }
  })

  it('applies the same tolerance to pitch feedback and sustained notes', () => {
    for (const toleranceCents of [40, 60]) {
      const settings = { ...S, toleranceCents }
      const scorer = new Scorer(notes, settings)
      feed(scorer, 1, 1.8, 64.45)
      expect(pitchMatches(64.45, 64, settings)).toBe(toleranceCents === 60)
      expect(scorer.status[0]).toBe(toleranceCents === 60 ? 'hit' : 'miss')
    }
  })

  it('folds octaves unless strict', () => {
    expect(pitchDistance(76.1, 64, false)).toBeCloseTo(0.1)
    expect(pitchDistance(76.1, 64, true)).toBeCloseTo(12.1)
    expect(pitchMatches(64.3, 64, S)).toBe(true)
    expect(pitchMatches(64.5, 64, S)).toBe(false)
    expect(pitchMatches(52, 64, { ...S, octaveStrict: true })).toBe(false)
  })
})

describe('Scorer', () => {
  it('hits when the pitch is held long enough inside the window', () => {
    const s = new Scorer(notes)
    feed(s, 0.9, 1.05, 64) // 150 ms, starts slightly early
    expect(s.status[0]).toBe('hit')
  })

  it('does not hit on a blip shorter than the hold time', () => {
    const s = new Scorer(notes)
    feed(s, 1.0, 1.05, 64)
    feed(s, 1.05, 1.1, null)
    expect(s.status[0]).toBe('pending')
  })

  it('misses after the note ends plus slack', () => {
    const s = new Scorer(notes)
    feed(s, 0, 1.8, 62)
    expect(s.status[0]).toBe('miss')
    expect(s.stats()).toMatchObject({ hits: 0, misses: 1, percent: 0 })
  })

  it('accepts the right note in another octave by default', () => {
    const s = new Scorer(notes)
    feed(s, 2.0, 2.2, 79)
    expect(s.status[1]).toBe('hit')
  })

  it('short notes need less hold', () => {
    const s = new Scorer(notes)
    feed(s, 3.0, 3.035, 60)
    expect(s.status[2]).toBe('hit')
  })

  it('counts streaks and percent', () => {
    const s = new Scorer(notes)
    feed(s, 0.95, 1.2, 64)
    feed(s, 1.95, 2.2, 67)
    feed(s, 2.5, 3.5, null)
    expect(s.stats()).toMatchObject({ hits: 2, misses: 1, judged: 3, percent: 67, bestStreak: 2, streak: 0 })
  })

  it('in wait mode never misses and reports the waiting note', () => {
    const s = new Scorer(notes)
    expect(s.waitingAt(0.5)).toBeNull()
    expect(s.waitingAt(1)).toBe(0)
    for (let i = 0; i < 100; i++) s.update(1, null, 0.05, 1, true) // 5 s of silence
    expect(s.status[0]).toBe('pending')
    for (let i = 0; i < 10; i++) s.update(1, 64, 0.01, 1, true)
    expect(s.status[0]).toBe('hit')
    expect(s.waitingAt(1)).toBeNull()
  })

  it('skips notes jumped over instead of counting them as misses', () => {
    const s = new Scorer(notes)
    s.skipBefore(2.5)
    feed(s, 2.5, 3.5, null)
    expect(s.status).toEqual(['skipped', 'skipped', 'miss'])
    expect(s.stats()).toMatchObject({ judged: 1, misses: 1 })
    s.resetFrom(0)
    expect(s.status).toEqual(['pending', 'pending', 'pending'])
  })

  it('resets judgements from a time on', () => {
    const s = new Scorer(notes)
    feed(s, 0, 2.8, null)
    expect(s.status.slice(0, 2)).toEqual(['miss', 'miss'])
    s.resetFrom(1.9)
    expect(s.status.slice(0, 2)).toEqual(['miss', 'pending'])
  })
})

describe('points and stars', () => {
  it('pays more for a hit closer to the note', () => {
    expect(hitPoints(0, 40)).toBe(100)
    expect(hitPoints(20, 40)).toBe(75)
    expect(hitPoints(40, 40)).toBe(50)
  })

  it('scores hits by accuracy and leaves misses at zero', () => {
    const s = new Scorer(notes)
    feed(s, 0.95, 1.2, 64) // dead on
    feed(s, 1.95, 2.2, 67.2) // 20 cents off
    feed(s, 2.5, 3.5, null)
    expect(s.points).toEqual([100, 75, 0])
    expect(s.stats().score).toBe(175)
  })

  it('multiplies points every COMBO_STEP hits in a row, up to the max', () => {
    expect(multiplierFor(0)).toBe(1)
    expect(multiplierFor(COMBO_STEP)).toBe(2)
    expect(multiplierFor(COMBO_STEP * 10)).toBe(MAX_MULTIPLIER)
    const many = Array.from({ length: COMBO_STEP + 1 }, (_, i) => ({ midi: 60, time: i, duration: 0.5 }))
    const s = new Scorer(many)
    for (let i = 0; i <= COMBO_STEP; i++) feed(s, i, i + 0.2, 60)
    expect(s.points[COMBO_STEP - 1]).toBe(100)
    expect(s.points[COMBO_STEP]).toBe(200)
  })

  it('clears points when a part is played again', () => {
    const s = new Scorer(notes)
    feed(s, 0.95, 1.2, 64)
    s.resetFrom(0)
    expect(s.stats().score).toBe(0)
  })

  it('gives stars at 50, 75 and 90 percent', () => {
    expect([0, 49, 50, 74, 75, 89, 90, 100].map(starsFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  })
})

describe('new attempt', () => {
  it('starts the best streak over when played from the top', () => {
    const s = new Scorer(notes)
    feed(s, 0.95, 1.2, 64)
    feed(s, 1.95, 2.2, 67)
    expect(s.stats().bestStreak).toBe(2)
    s.resetFrom(1.5) // seek back mid-song: keeps the best
    expect(s.stats().bestStreak).toBe(2)
    s.resetFrom(0)
    expect(s.stats().bestStreak).toBe(0)
  })
})
