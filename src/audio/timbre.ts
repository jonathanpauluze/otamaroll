import { schedulePitch, scheduleWah, type Articulation } from './articulation'
import * as Tone from 'tone'

export type GuideTimbre = 'otamatone' | 'simple'

/** A monophonic voice for the guide melody. */
export interface GuideVoice {
  play(freq: number, seconds: number, at: number, fx?: Articulation): void
  release(): void
  dispose(): void
}

/*
 * Otamatone model, fitted to a recording of a real one (harmonic levels of 7 notes
 * between F3 and A#4; mean error about 4 dB per harmonic):
 * - buzzy source (sawtooth) through a tiny speaker: a steep cut below ~475 Hz, so
 *   the fundamental of low notes is 20-30 dB under the strongest harmonic;
 * - the body of the sound sits around 1 kHz, falls off above ~1.5 kHz, with a
 *   narrow resonance near 3.85 kHz (the nasal "edge");
 * - notes swell in over ~80 ms and stop quickly; no vibrato or pitch scoop was
 *   measurable, and changes between notes are almost instant.
 */
function otamatoneVoice(out: Tone.ToneAudioNode) {
  const filters = [
    new Tone.Filter({ type: 'highpass', frequency: 475, Q: 3.9, rolloff: -48 }),
    new Tone.Filter({ type: 'peaking', frequency: 1056, Q: 1.9, gain: 12.5 }),
    new Tone.Filter({ type: 'lowpass', frequency: 1510, Q: 0.7, rolloff: -12 }),
    new Tone.Filter({ type: 'peaking', frequency: 3850, Q: 3.25, gain: 27 }),
    new Tone.Filter({ type: 'lowpass', frequency: 5000, Q: 0.7, rolloff: -24 }),
  ]
  for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1])
  filters[filters.length - 1].connect(out)
  const synth = new Tone.Synth({
    portamento: 0.015,
    volume: -15,
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.08, attackCurve: 'linear', decay: 0.1, sustain: 0.95, release: 0.05 },
  }).connect(filters[0])
  return {
    synth,
    dispose: () => {
      synth.dispose()
      for (const f of filters) f.dispose()
    },
  }
}

/** Plain soft tone (the guide of the first deliveries). */
function simpleVoice(out: Tone.ToneAudioNode) {
  const synth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.1, sustain: 0.7, release: 0.08 },
  }).connect(out)
  return {
    synth,
    dispose: () => synth.dispose(),
  }
}

export function createGuideVoice(timbre: GuideTimbre, out: Tone.ToneAudioNode): GuideVoice {
  const edge = new Tone.Filter({ type: 'peaking', frequency: 3800, Q: 3, gain: 0 }).connect(out)
  const body = new Tone.Filter({ type: 'peaking', frequency: 1080, Q: 1.6, gain: 0 }).connect(edge)
  const voice = timbre === 'otamatone' ? otamatoneVoice(body) : simpleVoice(body)
  const { synth } = voice
  let last = -Infinity
  function reset(at: number) {
    synth.detune.cancelScheduledValues(at)
    synth.detune.setValueAtTime(0, at)
    for (const band of [body, edge]) {
      band.gain.cancelScheduledValues(at)
      band.gain.setValueAtTime(0, at)
    }
  }
  return {
    play: (freq, seconds, at, fx) => {
      const t = Math.max(at, last + 0.002)
      last = t
      reset(t)
      synth.triggerAttackRelease(freq, seconds, t)
      // Finish ramps just before the boundary. Resetting the next note at the
      // exact same instant would cancel the entire preceding Web Audio ramp.
      const span = seconds - Math.min(0.002, seconds * 0.05)
      if (fx) schedulePitch(synth.detune, fx, t, span)
      if (fx?.wah) scheduleWah(body.gain, edge.gain, t, fx.duration, span, fx.wah)
    },
    release: () => {
      const now = Tone.getContext().rawContext.currentTime
      reset(now)
      synth.triggerRelease(now)
    },
    dispose: () => {
      voice.dispose()
      body.dispose()
      edge.dispose()
    },
  }
}
