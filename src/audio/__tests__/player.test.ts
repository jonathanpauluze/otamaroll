import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Chart } from '../../core/types'

// Fake Tone.js: a controllable audio clock and synths that record what they play.
const clock = vi.hoisted(() => ({ now: 0 }))
const log = vi.hoisted(() => [] as { kind: 'note' | 'click'; freq: number; at: number }[])

vi.mock('tone', () => {
  class Synth {
    kind: 'note' | 'click'
    constructor(opts: { oscillator?: { type?: string } }) {
      this.kind = opts.oscillator?.type === 'square' ? 'click' : 'note'
    }
    connect() { return this }
    toDestination() { return this }
    triggerAttackRelease(freq: number, _d: number, at: number) { log.push({ kind: this.kind, freq, at }) }
    triggerRelease() {}
    dispose() {}
    detune = { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }
  }
  class Filter {
    gain = { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }
    frequency = { cancelScheduledValues() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {}, rampTo() {} }
    connect() { return this }
    dispose() {}
  }
  class MonoSynth extends Synth {}
  class Vibrato {
    connect() { return this }
    dispose() {}
  }
  class Gain {
    gain = { rampTo() {} }
    toDestination() { return this }
  }
  return {
    Synth,
    MonoSynth,
    Filter,
    Vibrato,
    now: () => clock.now,
    Gain,
    start: async () => {},
    getContext: () => ({ rawContext: { get currentTime() { return clock.now }, outputLatency: 0, baseLatency: 0 } }),
  }
})

const { Player } = await import('../player')

// One note per beat at 60 bpm (1 s per beat), 4/4, 16 beats.
const chart: Chart = {
  version: 1, title: 't', bpm: 60, timeSignature: [4, 4], offset: 0,
  notes: Array.from({ length: 16 }, (_, i) => ({ midi: 60 + (i % 12), time: i, duration: 0.9 })),
}

/** Advances the fake clock, running the scheduler like the real interval would. */
function run(p: InstanceType<typeof Player>, seconds: number) {
  for (let t = 0; t < seconds; t += 0.025) {
    clock.now += 0.025
    ;(p as unknown as { tick(): void }).tick()
  }
}

describe('Player count-in', () => {
  beforeEach(() => {
    clock.now = 0
    log.length = 0
    vi.useFakeTimers()
  })

  it.each([1, 2, 3, 4, 6])('counts 4 to 1 before a fast %i/4 intro', async (numerator) => {
    const p = new Player()
    p.setChart({ ...chart, bpm: 180, timeSignature: [numerator, 4] })
    await p.play()
    expect(p.countInNumber(p.visualTime())).toBe(4)
    run(p, 3)
    const clicks = log.filter(e => e.kind === 'click')
    expect(clicks).toHaveLength(4)
    const first = log.find(e => e.kind === 'note')!
    expect(first.at - clicks[0].at).toBeCloseTo(8 / 3)
    expect(clicks.map(e => p.countInNumber(e.at - first.at + 0.01))).toEqual([4, 3, 2, 1])
    expect(p.countInNumber(0)).toBe(0)
  })

  it('skips both clicks and numbers when disabled', async () => {
    const p = new Player()
    p.setChart(chart)
    p.setCountIn(false)
    await p.play()
    expect(p.countInNumber(p.visualTime())).toBe(0)
    expect(log[0].kind).toBe('note')
    expect(log[0].at).toBeCloseTo(0.05)
  })

  it('stays silent during the count-in when starting mid-song', async () => {
    const p = new Player()
    p.setChart(chart)
    p.setCountIn(true)
    p.seek(8)
    await p.play()
    const start = clock.now + 0.05
    run(p, 5)
    const notesDuringCountIn = log.filter((e) => e.kind === 'note' && e.at < start + 4 - 1e-6)
    expect(notesDuringCountIn).toEqual([])
    expect(log.filter((e) => e.kind === 'click')).toHaveLength(4)
    // First note heard is the one at the resume point (beat 8), right after the 4 clicks.
    const first = log.find((e) => e.kind === 'note')!
    expect(first.at).toBeCloseTo(start + 4, 2)
  })

  it('applies a tempo change made during the count-in to the remaining clicks', async () => {
    const p = new Player()
    p.setChart(chart)
    p.setCountIn(true)
    p.seek(8)
    await p.play()
    run(p, 1.5) // 2 clicks heard at 1x (beats at 0 s and 1 s)
    p.setRate(0.5)
    run(p, 10)
    const clicks = log.filter((e) => e.kind === 'click').map((e) => e.at)
    expect(clicks).toHaveLength(4)
    // After the change, beats are 2 s apart.
    expect(clicks[3] - clicks[2]).toBeCloseTo(2, 2)
    expect(log.filter((e) => e.kind === 'note' && e.at < clicks[3] + 1e-6)).toEqual([])
  })
})

describe('Player editing', () => {
  beforeEach(() => {
    clock.now = 0
    log.length = 0
  })

  it('keeps the playhead when the chart is edited, and scrolls into the tail room', () => {
    const p = new Player()
    p.setChart(chart)
    p.seek(5)
    p.updateChart({ ...chart, notes: chart.notes.slice(0, 8) })
    expect(p.visualTime()).toBe(5)
    p.seek(30)
    expect(p.visualTime()).toBeCloseTo(7.9)
    p.setTailRoom(16)
    expect(p.duration).toBeCloseTo(23.9)
    p.seek(30)
    expect(p.visualTime()).toBeCloseTo(23.9)
  })
})
