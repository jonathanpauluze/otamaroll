export type NamingStyle = 'letters' | 'solfege'

const LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SOLFEGE = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si']

/** Colors of the natural notes, as in the reference videos. */
const NATURAL_COLORS: Record<number, number> = {
  0: 0xd9534f, // C red
  2: 0xeb9a3c, // D orange
  4: 0xf3cd3f, // E yellow
  5: 0x6ab85a, // F green
  7: 0x52a8dd, // G light blue
  9: 0x4b5aa8, // A dark blue
  11: 0x7a4aa0, // B purple
}

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12

export const isSharp = (midi: number) => !(pitchClass(midi) in NATURAL_COLORS)

export function noteName(midi: number, style: NamingStyle = 'letters'): string {
  const pc = pitchClass(midi)
  return (style === 'solfege' ? SOLFEGE : LETTERS)[pc]
}

export function noteNameWithOctave(midi: number, style: NamingStyle = 'letters'): string {
  return `${noteName(midi, style)}${Math.floor(midi / 12) - 1}`
}

function darken(color: number, factor: number): number {
  const r = Math.round(((color >> 16) & 0xff) * factor)
  const g = Math.round(((color >> 8) & 0xff) * factor)
  const b = Math.round((color & 0xff) * factor)
  return (r << 16) | (g << 8) | b
}

/** Natural notes use the video palette; sharps use the note below, darker. */
export function noteColor(midi: number): number {
  const pc = pitchClass(midi)
  if (pc in NATURAL_COLORS) return NATURAL_COLORS[pc]
  return darken(NATURAL_COLORS[pc - 1], 0.72)
}

export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/** Parses "G#3" style names (used for profile ranges). */
export function parseNote(name: string): number {
  const m = /^([A-G])(#?)(-?\d)$/.exec(name.trim())
  if (!m) throw new Error(`Nota inválida: ${name}`)
  const pc = LETTERS.indexOf(m[1] + m[2])
  return (Number(m[3]) + 1) * 12 + pc
}
