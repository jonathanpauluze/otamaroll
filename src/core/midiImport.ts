import { Midi } from '@tonejs/midi'
import type { Chart, ChartNote } from './types'

export interface TrackInfo {
  index: number
  name: string
  instrument: string
  noteCount: number
  /** Notes that start together with another note (would be dropped as chords). */
  chordNotes: number
  isPercussion: boolean
}

export interface ParsedMidi {
  midi: Midi
  title: string
  tracks: TrackInfo[]
}

export interface MonoResult {
  notes: ChartNote[]
  /** How many notes were removed because they were part of a chord. */
  droppedChordNotes: number
}

const SAME_ONSET = 0.02 // seconds

export function parseMidi(data: ArrayBuffer, fileName = 'Sem título'): ParsedMidi {
  const midi = new Midi(data)
  const tracks: TrackInfo[] = midi.tracks
    .map((t, index) => {
      const raw = t.notes.map((n) => ({ midi: n.midi, time: n.time, duration: n.duration }))
      return {
        index,
        name: t.name || `Trilha ${index + 1}`,
        instrument: t.instrument?.name ?? '',
        noteCount: t.notes.length,
        chordNotes: toMonophonic(raw).droppedChordNotes,
        isPercussion: t.instrument?.percussion ?? false,
      }
    })
    .filter((t) => t.noteCount > 0)
  const title = midi.name?.trim() || fileName.replace(/\.midi?$/i, '')
  return { midi, title, tracks }
}

/**
 * The Otamatone plays one note at a time: keep the highest note of each chord
 * (the melody) and cut notes short when the next one starts.
 */
export function toMonophonic(input: ChartNote[]): MonoResult {
  const sorted = [...input].sort((a, b) => a.time - b.time || b.midi - a.midi)
  const out: ChartNote[] = []
  let dropped = 0
  for (const n of sorted) {
    const prev = out[out.length - 1]
    if (prev && n.time - prev.time < SAME_ONSET) {
      // Same onset (humanized chords included): keep the highest pitch.
      if (n.midi > prev.midi) {
        prev.midi = n.midi
        prev.duration = n.duration
      }
      dropped++
      continue
    }
    if (prev && prev.time + prev.duration > n.time) {
      prev.duration = Math.max(0.01, n.time - prev.time)
    }
    out.push({ ...n })
  }
  return { notes: out, droppedChordNotes: dropped }
}

export function trackToChart(parsed: ParsedMidi, trackIndex: number): { chart: Chart; droppedChordNotes: number } {
  const { midi } = parsed
  const track = midi.tracks[trackIndex]
  const raw = track.notes.map((n) => ({ midi: n.midi, time: n.time, duration: n.duration }))
  const { notes, droppedChordNotes } = toMonophonic(raw)
  const ts = midi.header.timeSignatures[0]?.timeSignature ?? [4, 4]
  const bpm = midi.header.tempos[0]?.bpm ?? 120
  return {
    chart: {
      version: 1,
      title: parsed.title,
      bpm: Math.round(bpm * 100) / 100,
      timeSignature: [ts[0], ts[1]],
      offset: 0,
      notes,
    },
    droppedChordNotes,
  }
}
