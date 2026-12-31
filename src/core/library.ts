import { parseChartJson } from './editor'
import { parseMidi, trackToChart } from './midiImport'
import { songKey } from './records'
import { noteRange } from './transpose'
import type { Chart, ChartNote } from './types'

export const supportedSong = (name: string) => /\.(midi?|json)$/i.test(name)

export function describeSong(chart: Chart, id: string, source = '', dropped = 0) {
  const { notes } = chart
  const range = noteRange(notes)
  if (chart.timeSignature.some(n => n <= 0) || !Number.isFinite(chart.bpm) || chart.bpm <= 0) throw new Error('Invalid tempo or meter')
  if (!range || notes.some(n => !Number.isFinite(n.time + n.duration) || n.duration <= 0 || !Number.isInteger(n.midi) || n.midi < 0 || n.midi > 127)) {
    throw new Error('Invalid or empty melody')
  }
  const last = notes[notes.length - 1]
  return { chart, id, source, dropped, range, duration: last.time + last.duration, key: songKey(notes), level: difficulty(notes) }
}

export type LibrarySong = ReturnType<typeof describeSong>

// Estimate the work of moving the finger at the original tempo. Use the
// upper quartile so one isolated fast pair doesn't define the whole piece.
function difficulty(notes: ChartNote[]) {
  if (notes.length < 2) return 0
  const effort = notes.slice(1).map((note, i) => {
    const jump = Math.abs(note.midi - notes[i].midi)
    return (1 + jump / 3) / Math.max(0.08, note.time - notes[i].time)
  }).sort((a, b) => a - b)
  const score = effort[Math.floor(effort.length * 0.75)]
  return score < 3 ? 0 : score < 5 ? 1 : 2
}

export async function readSongFile(file: File): Promise<LibrarySong[]> {
  const path = file.webkitRelativePath || file.name
  if (!supportedSong(path)) throw new Error('Unsupported file')
  if (/\.json$/i.test(path)) {
    const chart = parseChartJson(await file.text(), file.name.slice(0, -5))
    return [describeSong(chart, path, path)]
  }
  const parsed = parseMidi(await file.arrayBuffer(), file.name)
  const tracks = parsed.tracks.filter(track => !track.isPercussion)
  if (!tracks.length) throw new Error('No melody')
  return tracks.map(track => {
    const { chart, droppedChordNotes } = trackToChart(parsed, track.index)
    if (tracks.length > 1) chart.title += ' · ' + (track.index + 1) + ' ' + track.name
    return describeSong(chart, path + ':' + track.index, path, droppedChordNotes)
  })
}

export async function readLibrary(files: File[], progress: (count: number) => void, signal: AbortSignal) {
  const songs: LibrarySong[] = []
  const failed: string[] = []
  for (const [i, file] of files.entries()) {
    if (signal.aborted) break
    try {
      for (const song of await readSongFile(file)) songs.push(song)
    } catch {
      failed.push(file.webkitRelativePath || file.name)
    }
    progress(i + 1)
  }
  return { songs, failed }
}
