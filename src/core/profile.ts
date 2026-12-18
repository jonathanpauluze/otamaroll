import { parseNote } from './pitch'
import type { Range } from './transpose'

export type SwitchPos = 'low' | 'mid' | 'high'
export type ModelKind = 'standard' | 'deluxe' | 'custom'

/**
 * A calibration point: the note `offset` semitones above the range's lowest note
 * sits at `pos` along the stem (0 = top, near the hook; 1 = bottom, near the head).
 * Offsets are relative so one calibration serves every switch position.
 */
export interface Anchor {
  offset: number
  pos: number
}

export interface Profile {
  id: string
  name: string
  model: ModelKind
  switch: SwitchPos
  ranges: Record<SwitchPos, Range>
  /** True while the ranges are the published estimate (not measured on this unit). */
  estimated: boolean
  /** Semitones above the lowest note used to fit songs (top/middle of the stem). */
  comfortSpan: number
  anchors: Anchor[]
}

const r = (low: string, high: string): Range => ({ low: parseNote(low), high: parseNote(high) })

/**
 * MID ranges measured on real units during testing (Standard F3–A5, Deluxe F3–E6;
 * the official site also places F near the top of the stem). LOW/HIGH come from
 * one owner's tuner measurements (LessWrong). All marked estimated: units vary.
 */
const FACTORY: Record<'standard' | 'deluxe', Omit<Profile, 'id'>> = {
  standard: {
    name: 'Otamatone Standard',
    model: 'standard',
    switch: 'mid',
    ranges: { low: r('A#1', 'D#4'), mid: r('F3', 'A5'), high: r('A#5', 'D#8') },
    estimated: true,
    comfortSpan: 18,
    anchors: [],
  },
  deluxe: {
    name: 'Otamatone Deluxe',
    model: 'deluxe',
    switch: 'mid',
    ranges: { low: r('F1', 'C4'), mid: r('F3', 'E6'), high: r('E5', 'A#7') },
    estimated: true,
    comfortSpan: 18,
    anchors: [],
  },
}

export function factoryProfile(model: 'standard' | 'deluxe'): Profile {
  return structuredClone({ id: model, ...FACTORY[model] })
}

export function factoryProfiles(): Profile[] {
  return [factoryProfile('standard'), factoryProfile('deluxe')]
}

export const isFactoryId = (id: string) => id === 'standard' || id === 'deluxe'

/** Factory calibration for a profile's model (custom models fall back to the Standard). */
export function factoryCalibration(p: Profile): Profile {
  const f = factoryProfile(p.model === 'deluxe' ? 'deluxe' : 'standard')
  return { ...p, ranges: f.ranges, estimated: f.estimated, comfortSpan: f.comfortSpan, anchors: f.anchors }
}

/** Whether a profile's ranges or positions differ from its factory calibration. */
export function isCalibrated(p: Profile): boolean {
  const f = factoryCalibration(p)
  return JSON.stringify([p.ranges, p.anchors]) !== JSON.stringify([f.ranges, f.anchors])
}

export function activeRange(p: Profile): Range {
  return p.ranges[p.switch]
}

export function comfortRange(p: Profile): Range {
  const range = activeRange(p)
  return { low: range.low, high: Math.min(range.high, range.low + p.comfortSpan) }
}

export function newProfileId() {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}
