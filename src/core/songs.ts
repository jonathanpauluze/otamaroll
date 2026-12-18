import { parseNote } from './pitch'
import type { Chart, ChartNote } from './types'

/**
 * Built-in songs: simple, public-domain melodies to start with.
 * Melodies are written as "NOTE:beats" tokens (beats count quarter notes; "r" is a
 * rest; "|" marks bars and is ignored). Notes are held for most of their length
 * so repeated notes are heard apart.
 */
export interface Song {
  id: string
  title: { 'pt-BR': string; en: string }
  bpm: number
  timeSignature: [number, number]
  melody: string
}

export const SONGS: Song[] = [
  {
    id: 'ode-to-joy',
    title: { 'pt-BR': 'Ode à Alegria', en: 'Ode to Joy' },
    bpm: 100,
    timeSignature: [4, 4],
    melody: `E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 |
             E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2`,
  },
  {
    id: 'twinkle',
    title: { 'pt-BR': 'Brilha, brilha, estrelinha', en: 'Twinkle, Twinkle, Little Star' },
    bpm: 100,
    timeSignature: [4, 4],
    melody: `C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 |
             G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 |
             C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2`,
  },
  {
    id: 'mary-lamb',
    title: { 'pt-BR': 'Mary Had a Little Lamb', en: 'Mary Had a Little Lamb' },
    bpm: 110,
    timeSignature: [4, 4],
    melody: `E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 |
             E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4`,
  },
  {
    id: 'frere-jacques',
    title: { 'pt-BR': 'Frère Jacques', en: 'Frère Jacques' },
    bpm: 110,
    timeSignature: [4, 4],
    melody: `C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 |
             G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 |
             C4 G3 C4:2 | C4 G3 C4:2`,
  },
  {
    id: 'happy-birthday',
    title: { 'pt-BR': 'Parabéns pra você', en: 'Happy Birthday' },
    bpm: 100,
    timeSignature: [3, 4],
    melody: `r:2 G4:.75 G4:.25 | A4 G4 C5 | B4:2 G4:.75 G4:.25 | A4 G4 D5 |
             C5:2 G4:.75 G4:.25 | G5 E5 C5 | B4 A4 F5:.75 F5:.25 | E5 C5 D5 | C5:3`,
  },
  {
    id: 'london-bridge',
    title: { 'pt-BR': 'London Bridge', en: 'London Bridge' },
    bpm: 100,
    timeSignature: [4, 4],
    melody: `G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4 E4 F4:2 | E4 F4 G4:2 |
             G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4:2 G4:2 | E4 C4:3`,
  },
  {
    id: 'old-macdonald',
    title: { 'pt-BR': 'Old MacDonald', en: 'Old MacDonald Had a Farm' },
    bpm: 110,
    timeSignature: [4, 4],
    melody: `G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4 |
             G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:4`,
  },
  {
    id: 'jingle-bells',
    title: { 'pt-BR': 'Jingle Bells (Bate o sino)', en: 'Jingle Bells' },
    bpm: 120,
    timeSignature: [4, 4],
    melody: `E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 |
             F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2 |
             E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 |
             F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4`,
  },
  {
    id: 'silent-night',
    title: { 'pt-BR': 'Noite Feliz', en: 'Silent Night' },
    bpm: 80,
    timeSignature: [6, 8],
    melody: `G4:.75 A4:.25 G4:.5 E4:1.5 | G4:.75 A4:.25 G4:.5 E4:1.5 |
             D5:1 D5:.5 B4:1.5 | C5:1 C5:.5 G4:1.5 |
             A4:1 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5 |
             A4:1 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5 |
             D5:1 D5:.5 F5:.75 D5:.25 B4:.5 | C5:1.5 E5:1.5 |
             C5:.75 G4:.25 E4:.5 G4:.75 F4:.25 D4:.5 | C4:3`,
  },
]

/** Parses "NOTE:beats" tokens into notes (seconds at `bpm`). */
export function parseMelody(melody: string, bpm: number): ChartNote[] {
  const spb = 60 / bpm
  const notes: ChartNote[] = []
  let beat = 0
  for (const token of melody.split(/\s+/)) {
    if (!token || token === '|') continue
    const [name, len = '1'] = token.split(':')
    const beats = Number(len)
    if (!Number.isFinite(beats) || beats <= 0) throw new Error(`bad length in "${token}"`)
    if (name !== 'r') {
      const midi = parseNote(name) // throws on a bad name
      // Short notes keep a fixed small gap; long ones are held for 92%.
      const dur = Math.max(beats * spb * 0.92, beats * spb - 0.06)
      notes.push({ midi, time: beat * spb, duration: Math.min(dur, beats * spb - 0.02) })
    }
    beat += beats
  }
  return notes
}

/** Total beats of a melody (to check that bars add up). */
export function melodyBeats(melody: string): number {
  return melody
    .split(/\s+/)
    .filter((tk) => tk && tk !== '|')
    .reduce((sum, tk) => sum + Number(tk.split(':')[1] ?? '1'), 0)
}

export function songChart(song: Song, lang: 'pt-BR' | 'en'): Chart {
  return {
    version: 1,
    title: song.title[lang],
    bpm: song.bpm,
    timeSignature: song.timeSignature,
    offset: 0,
    notes: parseMelody(song.melody, song.bpm),
  }
}
