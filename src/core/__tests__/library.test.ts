import { Midi } from '@tonejs/midi'
import { describe, expect, it } from 'vitest'
import { describeSong, readLibrary, readSongFile, supportedSong } from '../library'
import { parseChartJson } from '../editor'

const data = JSON.stringify({ version: 1, notes: [{ midi: 60, time: 0, duration: 1 }] })

describe('local songs', () => {
  it('recognises supported extensions only', () => {
    expect(['a.mid', 'b.MIDI', 'c.Json', 'd.mid.txt', 'e.otamaroll'].filter(supportedSong)).toEqual(['a.mid', 'b.MIDI', 'c.Json'])
  })

  it('keeps relative paths and continues past invalid files', async () => {
    const file = new File([data], 'Study.json')
    Object.defineProperty(file, 'webkitRelativePath', { value: 'Set/Study.json' })
    const progress: number[] = []
    const result = await readLibrary([new File(['{}'], 'other.json'), file, new File([data], 'Study.json')],
      n => progress.push(n), new AbortController().signal)
    expect(result.failed).toEqual(['other.json'])
    expect(result.songs.map(s => s.id)).toEqual(['Set/Study.json', 'Study.json'])
    expect(result.songs[0].chart.title).toBe('Study')
    expect(progress).toEqual([1, 2, 3])
  })

  it('separates MIDI tracks and skips percussion', async () => {
    const midi = new Midi()
    for (const channel of [0, 1, 9]) {
      const track = midi.addTrack()
      track.channel = channel
      track.addNote({ midi: 60 + channel, time: 0, duration: 1 })
    }
    const songs = await readSongFile(new File([Uint8Array.from(midi.toArray())], 'Test.mid'))
    expect(songs.map(s => s.range.low)).toEqual([60, 61])
    expect(songs[0].chart.title).not.toBe(songs[1].chart.title)
  })

  it('rejects empty charts and out-of-range MIDI numbers', async () => {
    for (const text of ['{"version":1,"notes":[]}', data.replace('60', '199')]) {
      await expect(readSongFile(new File([text], 'invalid.json'))).rejects.toThrow()
    }
  })

  it('rates quick jumps above slow steps', () => {
    const chart = parseChartJson(data)
    const level = (midi: number, time: number) => describeSong({ ...chart,
      notes: [...chart.notes, { midi, time, duration: 0.2 }] }, 'test').level
    expect(level(61, 1)).toBeLessThan(level(72, 0.25))
  })
})
