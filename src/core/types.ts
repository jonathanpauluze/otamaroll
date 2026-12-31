/** A single note in a chart. Times are in seconds at 1x tempo. */
export interface ChartNote {
  midi: number
  time: number
  duration: number
  slide?: boolean
  slideStart?: 'early' | 'normal' | 'late'
  slideCurve?: 'linear' | 'smooth'
  vibrato?: boolean
  vibratoSpeed?: 'slow' | 'normal' | 'fast'
  vibratoDepth?: 'light' | 'medium' | 'strong'
  wah?: boolean
  wahMotion?: 'single' | 'double' | 'triple' | 'open'
  wahDepth?: 'light' | 'medium' | 'full'
}

/** Internal chart format (also the base for the editor and the `.otama` bundle). */
export interface Chart {
  version: 1
  title: string
  artist?: string
  bpm: number
  timeSignature: [number, number]
  /** Seconds to shift the notes against the backing audio (reserved for bundles). */
  offset: number
  notes: ChartNote[]
  /** Reserved for bundles: path of the backing track inside the bundle. */
  audio?: string
}
