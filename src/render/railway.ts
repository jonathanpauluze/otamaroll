import { Application, BitmapText, Container, Graphics } from 'pixi.js'
import { midiAtY, mirrorLayout, type PitchLayout } from '../core/layout'
import { gridStep, type GridDiv } from '../core/editor'
import { pitchClass, noteColor, noteName, noteNameWithOctave, type NamingStyle } from '../core/pitch'
import type { Anchor } from '../core/profile'
import { pitchDistance, pitchMatches, type ScoreSettings, type NoteStatus } from '../core/scoring'
import { noteRange, type Range } from '../core/transpose'
import { canSlide, slideStart, slideProgress, vibratoSettings, wahCycles, wahEnvelope, wahOpening } from '../core/techniques'
import type { Chart, ChartNote } from '../core/types'

export interface RailwayOptions {
  lesson?: boolean
  chart: Chart
  transpose: number
  highContrast: boolean
  naming: NamingStyle
  zoom: number
  selecting: boolean
  loop: { a: number | null; b: number | null }
  hideUnused: boolean
  /** Active switch range of the instrument and its calibration (mirror mode). */
  stemRange: Range
  anchors: Anchor[]
  /** Chart editor: every semitone gets a line, grid lines, true note lengths. */
  editing: boolean
  grid: GridDiv
  selected: number | null
  dark: boolean
}

/** What is under the pointer in the editor. */
export interface NoteHit {
  index: number
  /** 'end': the right edge (resize); 'body': the rest (move). */
  part: 'body' | 'end'
}

/** Live mic practice state the railway draws (read every frame). */
export interface PracticeView {
  hits: number
  statuses: NoteStatus[] | null
  detected: number | null
  waiting: number | null
  settings: ScoreSettings
}

interface WahCue {
  symbol: Container
  dot: Graphics
  offset: number
}

// Keep the superscript upright even when the cues sit below a high note.
function techniqueMarks(note: ChartNote, width: number, height: number, ink: number, bg: number, below: boolean) {
  const marks = new Container()
  const direction = below ? 1 : -1
  const y = direction * (height / 2 + 10)
  const cues: WahCue[] = []
  if (note.wah) {
    const count = wahCycles(note)
    const compact = count > 1 && width < count * 28
    const slots = compact ? 1 : count || 1
    const span = width / slots
    const size = compact ? 26 : count ? 18 : 10
    for (let i = 0; i < slots; i++) {
      const offset = i * span + Math.max(0, (span - size) / 2)
      const symbol = new Container()
      const outline = symbol.addChild(new Graphics())
      symbol.position.set(offset, y)
      const cx = count ? 13 : 5
      if (count) {
        for (const [color, weight] of [[bg, 4], [ink, 2]]) {
          outline.moveTo(1, 0).lineTo(6, 0).stroke({ color, width: weight, cap: 'round' })
        }
      }
      outline.circle(cx, 0, 5.5).fill(bg)
      outline.circle(cx, 0, 4).stroke({ color: ink, width: 1.7 })
      const dot = new Graphics().circle(cx, 0, 3.5).fill(ink)
      dot.alpha = 0
      symbol.addChild(dot)
      if (compact) {
        const exponent = new BitmapText({
          text: String(count),
          style: { fontFamily: FONT, fontSize: 10, fill: ink, fontWeight: 'bold' },
        })
        exponent.position.set(19, -11)
        symbol.addChild(exponent)
      }
      marks.addChild(symbol)
      cues.push({ symbol, dot, offset })
    }
  }
  if (note.vibrato) {
    const { hz, cents } = vibratoSettings(note)
    const amplitude = 3 * cents / 32
    const start = 2
    const wave = marks.addChild(new Graphics())
    const waveY = note.wah ? y + direction * 17 : y
    const length = Math.min(96, Math.max(18, width - start - 3))
    for (const [color, weight] of [[bg, 4], [ink, 2]]) {
      wave.moveTo(start, waveY)
      for (let x = 1; x <= length; x++) wave.lineTo(start + x, waveY + amplitude * Math.sin(x * Math.PI * hz / 24))
      wave.stroke({ width: weight, color, cap: 'round' })
    }
  }
  return { marks, cues }
}

interface NoteSprite {
  cues?: WahCue[]
  note: ChartNote
  slide?: { start: number; end: number; dy: number }
  view: Container
  ring: Graphics
  sel: Graphics
  time: number
  end: number
  midi: number
  width: number
}

/** Railway colors per theme (note colors stay the same in both). */
const PALETTES = {
  light: { bg: 0xfaf7ee, line: 0x6f6b61, bar: 0x2f2f33, frame: 0xeeeae0, frameLine: 0xc3bcac, stem: 0x26262b, ink: 0x1f1f23, ring: 0xffffff, loop: 0x5a78e6 },
  dark: { bg: 0x191918, line: 0xaaa89f, bar: 0xd6d6dc, frame: 0x363633, frameLine: 0x52524c, stem: 0x0c0c0e, ink: 0xf6f3e9, ring: 0xffffff, loop: 0x7896ff },
}
type Palette = (typeof PALETTES)['light']

const OUT_OF_RANGE = 0xd12f2f
// Pick the higher-contrast ink once per pitch, including the darker sharps.
const noteInks = Array.from({ length: 12 }, (_, pc) => {
  const color = noteColor(pc)
  const linear = (shift: number) => {
    const c = ((color >> shift) & 255) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * linear(16) + 0.7152 * linear(8) + 0.0722 * linear(0)
  return (luminance + 0.05) ** 2 > 0.05 * 1.05 ? 0x000000 : 0xffffff
})

const HIT = 0x2e9d4f
const STEM_W = 46
const LABEL_COL = 44
/** Narrow canvases (phones): a slimmer stem with the labels inside it, for more look-ahead. */
const COMPACT_W = 640
const COMPACT_STEM_W = 34
const COMPACT_LABEL_COL = 8
/** Radius of the active note's dot on the compact stem. */
const ACTIVE_R = 12
const MARGIN_Y = 24
/** Thickest a pill gets when sized by the song's pitches. */
const PILL_MAX = 30
const FONT = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'

const darker = (c: number, f = 0.78) =>
  (Math.round(((c >> 16) & 0xff) * f) << 16) | (Math.round(((c >> 8) & 0xff) * f) << 8) | Math.round((c & 0xff) * f)

const REBUILD_KEYS: (keyof RailwayOptions)[] = [
  'chart',
  'transpose',
  'highContrast',
  'naming',
  'zoom',
  'hideUnused',
  'stemRange',
  'anchors',
  'editing',
  'dark',
]

/**
 * Horizontal railway rendered with PixiJS. React only feeds options; the
 * per-frame work (moving notes) happens in the Pixi ticker using `getTime()`.
 */
export class Railway {
  private app = new Application()
  private ready = false
  private destroyed = false
  private resizeObserver: ResizeObserver | null = null

  private staff = new Graphics()
  private bars = new Graphics()
  private loopShade = new Graphics()
  private notesLayer = new Container()
  private eyes: Graphics | null = null
  private smile: Graphics | null = null
  private lastHits = 0
  private happyUntil = 0
  private blinkAt = performance.now() + 3500
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private mouth: Graphics | null = null
  private isPlaying: () => boolean
  private stemLayer = new Container()
  private indicator = new Graphics()
  private notesMask = new Graphics()

  private sprites: NoteSprite[] = []
  private layout: PitchLayout | null = null
  private opts: RailwayOptions | null = null
  private hitX = 0
  private compact = false
  private stemW = STEM_W
  private labelCol = LABEL_COL
  /**
   * Compact stem: the note being played, as its own labelled dot drawn over everything
   * (the row may have no label of its own where the stem is tight).
   */
  private activeTag = new Container()
  private activeTagBg = new Graphics()
  private activeTagText = new BitmapText({ text: '', style: { fontFamily: FONT, fontSize: 12, fill: 0xffffff, fontWeight: 'bold' } })
  /** Editor: the pitch row under the pointer (displayed midi), lit on the railway. */
  private hoverMidi: number | null = null
  private hoverBand = new Graphics()
  private hoverTag = new Container()
  private hoverTagBg = new Graphics()
  private hoverTagText = new BitmapText({ text: '', style: { fontFamily: FONT, fontSize: 11, fill: 0xffffff, fontWeight: 'bold' } })
  private pal: Palette = PALETTES.light

  private getTime: () => number
  private getSilentBefore: () => number | null
  private getPractice: () => PracticeView | null

  /**
   * `getSilentBefore`: notes before this song time are dimmed (count-in from mid-song).
   * `getPractice`: mic practice state (hits, misses, waiting note, heard pitch).
   */
  constructor(
    getTime: () => number,
    isPlaying: () => boolean,
    getSilentBefore: () => number | null = () => null,
    getPractice: () => PracticeView | null = () => null,
  ) {
    this.isPlaying = isPlaying
    this.getTime = getTime
    this.getSilentBefore = getSilentBefore
    this.getPractice = getPractice
  }

  async mount(el: HTMLElement) {
    await this.app.init({
      resizeTo: el,
      background: PALETTES.light.bg,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    })
    if (this.destroyed) {
      // Another railway may already be mounted. Passing true also clears global Pixi resources.
      this.app.destroy({ removeView: true })
      return
    }
    el.appendChild(this.app.canvas)
    this.hoverTagText.anchor.set(0.5)
    this.hoverTag.addChild(this.hoverTagBg, this.hoverTagText)
    this.activeTagText.anchor.set(0.5)
    this.activeTag.addChild(this.activeTagBg, this.activeTagText)
    this.app.stage.addChild(this.loopShade, this.staff, this.bars, this.hoverBand, this.notesLayer, this.stemLayer, this.indicator, this.activeTag, this.hoverTag, this.notesMask)
    this.notesLayer.mask = this.notesMask
    this.app.renderer.on('resize', () => this.rebuild())
    // `resizeTo` only follows window resizes; panels opening above or below change the host too.
    this.resizeObserver = new ResizeObserver(() => {
      this.app.resize()
      this.rebuild()
    })
    this.resizeObserver.observe(el)
    this.app.ticker.add(() => this.frame())
    this.ready = true
    this.rebuild()
  }

  destroy() {
    this.destroyed = true
    this.resizeObserver?.disconnect()
    if (this.ready) this.app.destroy({ removeView: true }, { children: true })
  }

  update(opts: RailwayOptions) {
    const prev = this.opts
    this.opts = opts
    if (!this.ready) return
    if (!prev || REBUILD_KEYS.some((k) => prev[k] !== opts[k])) this.rebuild()
  }

  /* ---------- static parts ---------- */

  private rebuild() {
    if (!this.ready || !this.opts) return
    const { chart, transpose, hideUnused, stemRange, anchors } = this.opts
    this.pal = this.opts.dark ? PALETTES.dark : PALETTES.light
    this.app.renderer.background.color = this.pal.bg
    const w = this.app.screen.width
    const h = this.app.screen.height
    const used = this.opts.editing ? 'all' : hideUnused ? new Set(chart.notes.map((n) => n.midi + transpose)) : null

    const range = noteRange(chart.notes) ?? { low: 60, high: 72 }
    const songRange = { low: range.low + transpose, high: range.high + transpose }
    if (!this.opts.editing) this.hoverMidi = null
    this.compact = w < COMPACT_W
    this.stemW = this.compact ? COMPACT_STEM_W : STEM_W
    this.labelCol = this.compact ? COMPACT_LABEL_COL : LABEL_COL
    const L = mirrorLayout(songRange, stemRange, anchors, MARGIN_Y, h - MARGIN_Y * 2, used)
    // Outside the editor, size the pills by the song's own pitches rather than the
    // tightest semitone of the stem: positions stay put, the notes just get thicker.
    // (The editor keeps the semitone size, as every row there is a target.)
    let pillH = L.pillH
    if (!this.opts.editing) {
      const ys = [...new Set(chart.notes.map((n) => n.midi + transpose))].map(L.yFor).sort((a, b) => a - b)
      let gap = Infinity
      for (let i = 1; i < ys.length; i++) gap = Math.min(gap, ys[i] - ys[i - 1])
      if (!Number.isFinite(gap)) gap = L.minGap
      pillH = Math.max(L.pillH, Math.min(PILL_MAX, gap * 0.85))
    }
    this.layout = { ...L, pillH }
    this.hitX = this.labelCol + this.stemW + 8
    // Notes disappear into the stem: nothing is drawn left of its middle.
    const clipX = this.labelCol + this.stemW / 2
    this.notesMask.clear().rect(clipX, 0, w - clipX, h).fill({ color: 0xffffff })
    this.drawStaff(w)
    this.drawStem()
    this.buildNotes()
  }

  private noteInk(midi: number) {
    return this.opts!.highContrast ? noteInks[pitchClass(midi)] : 0xffffff
  }

  private drawStaff(w: number) {
    const L = this.layout!
    const g = this.staff.clear()
    // The rest of the stem stays faintly ruled, so the song's lines keep their place
    // among all the natural notes, as on the real instrument.
    if (!this.opts!.editing) {
      const shown = new Set(L.lines.map((l) => l.midi))
      for (let m = L.low; m <= L.high; m++) {
        if (shown.has(m) || [1, 3, 6, 8, 10].includes(m % 12)) continue
        const y = L.yFor(m)
        g.moveTo(this.hitX, y).lineTo(w, y).stroke({ width: 1, color: this.pal.line, alpha: this.opts!.highContrast ? 0.085 : 0.14 })
      }
    }
    for (const line of L.lines) {
      const y = L.yFor(line.midi)
      g.moveTo(this.hitX, y).lineTo(w, y).stroke({ width: line.sharp ? 1 : 1.5, color: this.pal.line, alpha: line.sharp ? 0.3 : 0.55 })
    }
  }

  private drawStem() {
    const L = this.layout!
    const naming = this.opts!.naming
    this.stemLayer.removeChildren().forEach((c) => c.destroy())
    const stemX = this.labelCol
    const top = L.stemTop
    const bottom = Math.min(this.app.screen.height - 6, L.stemBottom)

    // Use only the existing margin. The playable strip and pitch mapping stay fixed.
    const cap = !this.opts!.editing && top >= 22 ? Math.min(30, top - 3) : 8
    const body = new Graphics()
      .roundRect(stemX - 4, top - cap, this.stemW + 8, bottom - top + cap + 8, 12)
      .fill({ color: this.pal.frame })
      .stroke({ width: 1, color: this.pal.frameLine })
      .roundRect(stemX + 4, top, this.stemW - 8, bottom - top, (this.stemW - 8) / 2)
      .fill({ color: this.pal.stem })
    this.stemLayer.addChild(body)
    this.eyes = this.smile = this.mouth = null
    if (cap > 8) {
      const cx = stemX + this.stemW / 2
      const cy = top - cap / 2
      this.eyes = new Graphics().circle(-8, 0, 1.85).circle(8, 0, 1.85).fill(this.pal.ink)
      this.eyes.position.set(cx, cy - 2)
      this.smile = new Graphics()
        .moveTo(-10, -1).quadraticCurveTo(-8, -5, -6, -1)
        .moveTo(6, -1).quadraticCurveTo(8, -5, 10, -1)
        .moveTo(-5, 2).quadraticCurveTo(0, 8, 5, 2)
        .stroke({ color: this.pal.ink, width: 1.8, cap: 'round' })
      this.smile.position.set(cx, cy)
      this.smile.visible = false
      this.stemLayer.addChild(this.eyes, this.smile)
      this.mouth = new Graphics().ellipse(0, 0, 5, 4).fill(this.pal.ink)
      this.mouth.position.set(cx, cy + 3)
      this.stemLayer.addChild(this.mouth)
    }

    // Wide: labels in their own column, dashes on the stem. Compact: the labels sit on
    // the stem itself (dashes only where a label is left out).
    const labelX = this.compact ? stemX + this.stemW / 2 : this.labelCol / 2
    const maxR = this.compact ? (this.stemW - 8) / 2 - 1 : 15
    const r = Math.max(6, Math.min(maxR, L.minGap * 0.45))
    if (this.opts!.editing) {
      this.drawEditorLabels(labelX)
      return
    }
    for (const line of L.lines) {
      const y = L.yFor(line.midi)
      const color = noteColor(line.midi)
      const labelled = !(line.sharp && r < 9) // no room for sharp labels on a tight stem
      if (!this.compact || !labelled) {
        const dash = new Graphics()
        for (let x = stemX + 10; x < stemX + this.stemW - 10; x += 7) dash.moveTo(x, y).lineTo(x + 4, y)
        dash.stroke({ width: line.sharp ? 1 : 2, color })
        this.stemLayer.addChild(dash)
      }
      if (!labelled) continue
      const dot = new Graphics().circle(labelX, y, r).fill({ color })
      const text = noteName(line.midi, naming)
      const label = new BitmapText({
        text,
        style: { fontFamily: FONT, fontSize: Math.max(7, Math.round(r * (text.length > 2 ? 0.75 : text.length > 1 ? 0.95 : 1.15))), fill: this.noteInk(line.midi), fontWeight: 'bold' },
      })
      label.anchor.set(0.5)
      label.position.set(labelX, y)
      this.stemLayer.addChild(dot, label)
    }
  }

  /**
   * Editor stem: every semitone is a row, too many for coloured dots. The colour stays
   * on the dashes; the names become plain text: every C with its octave, other natural
   * notes where there is room.
   */
  private drawEditorLabels(labelX: number) {
    const L = this.layout!
    const naming = this.opts!.naming
    const stemX = this.labelCol
    const fontSize = 10
    const room = fontSize + 3
    for (const line of L.lines) {
      const y = L.yFor(line.midi)
      const dash = new Graphics()
      for (let x = stemX + 10; x < stemX + this.stemW - 10; x += 7) dash.moveTo(x, y).lineTo(x + 4, y)
      dash.stroke({ width: line.sharp ? 1 : 2, color: noteColor(line.midi), alpha: line.sharp ? 0.6 : 1 })
      this.stemLayer.addChild(dash)
    }
    const naturals = L.lines.filter((l) => !l.sharp)
    const isC = (m: number) => ((m % 12) + 12) % 12 === 0
    const taken: number[] = []
    const fits = (y: number) => taken.every((t) => Math.abs(t - y) >= room)
    // Cs first, so they are never crowded out; then the rest, where they fit.
    for (const pass of [true, false]) {
      for (const line of naturals) {
        if (isC(line.midi) !== pass) continue
        const y = L.yFor(line.midi)
        if (!pass && !fits(y)) continue
        taken.push(y)
        const label = new BitmapText({
          text: pass ? noteNameWithOctave(line.midi, naming) : noteName(line.midi, naming),
          style: { fontFamily: FONT, fontSize, fill: pass ? this.pal.ink : this.pal.line, fontWeight: pass ? 'bold' : 'normal' },
        })
        label.anchor.set(0.5)
        label.position.set(labelX, y)
        // On the compact stem the text sits over the dashes: give it the stem's colour behind.
        if (this.compact) {
          const w = label.width + 6
          this.stemLayer.addChild(new Graphics().roundRect(labelX - w / 2, y - 7, w, 14, 4).fill({ color: this.pal.stem }))
        }
        this.stemLayer.addChild(label)
      }
    }
  }

  /** Editor: light the pitch row under the pointer (displayed midi), or none. */
  setHover(midi: number | null) {
    this.hoverMidi = midi
  }

  private buildNotes() {
    const L = this.layout!
    const { chart, transpose, naming, zoom, highContrast, editing } = this.opts!
    this.notesLayer.removeChildren().forEach((c) => c.destroy({ children: true }))
    this.sprites = []
    const pillH = L.pillH
    const fontSize = Math.round(pillH * (highContrast && !editing ? 0.69 : 0.62))

    for (const [i, n] of chart.notes.entries()) {
      const midi = n.midi + transpose
      const color = noteColor(midi)
      const ok = L.inRange(midi)
      // The editor shows true lengths (a small gap keeps neighbours apart).
      const width = this.opts!.editing ? Math.max(6, n.duration * zoom - 2) : Math.max(pillH, n.duration * zoom)
      const view = new Container()
      const radius = highContrast ? Math.min(width / 2, pillH * 0.39) : pillH / 2
      const pill = new Graphics()
        .roundRect(0, -pillH / 2, width, pillH, radius)
        .fill({ color })
        .stroke({ width: ok ? (highContrast ? 1 : 2) : 3, color: ok ? darker(color) : OUT_OF_RANGE, alignment: 1 })
      // Recess the lower edge inside the original bounds to preserve timing.
      if (highContrast && ok && !editing) {
        pill.moveTo(radius, pillH / 2 - 1).lineTo(width - radius, pillH / 2 - 1)
          .stroke({ width: 2, color: 0x000000, alpha: 0.14, cap: 'round' })
      }
      const label = new BitmapText({
        text: noteName(midi, naming),
        style: { fontFamily: FONT, fontSize, fill: this.noteInk(midi), fontWeight: 'bold' },
      })
      const inset = pillH * (highContrast ? 0.34 : 0.38)
      const centered = highContrast ? width < label.width + inset * 2 : width <= pillH
      if (highContrast && label.width > width - 4) label.scale.set((width - 4) / label.width)
      label.anchor.set(centered ? 0.5 : 0, 0.5)
      label.position.set(centered ? width / 2 : inset, highContrast ? -0.5 : 0)
      // Green outline shown once the note was played right (mic practice).
      const ring = new Graphics()
        .roundRect(-3, -pillH / 2 - 3, width + 6, pillH + 6, radius + 3)
        .stroke({ width: 3, color: HIT })
      ring.visible = false
      // Selection: a thin outline close to the pill (a thick one turns short notes into targets).
      const sel = new Graphics()
        .roundRect(-2, -pillH / 2 - 2, width + 4, pillH + 4, radius + 2)
        .stroke({ width: 2, color: this.pal.ink })
      sel.visible = false
      if (width < fontSize * 0.9) label.visible = false
      let slide: NoteSprite['slide']
      if (n.slide && canSlide(chart.notes, i)) {
        const next = chart.notes[i + 1]
        const start = n.time + n.duration * slideStart(n)
        const dy = L.yFor(next.midi + transpose) - L.yFor(midi)
        slide = { start, end: next.time, dy }
        const link = new Graphics()
        for (const [ink, weight] of [[this.pal.bg, 7], [color, 4]]) {
          const x0 = (start - n.time) * zoom
          const x1 = (next.time - n.time) * zoom
          link.moveTo(x0, 0)
          if (n.slideCurve === 'smooth') {
            const third = (x1 - x0) / 3
            link.bezierCurveTo(x0 + third, 0, x1 - third, dy, x1, dy)
          } else link.lineTo(x1, dy)
          link.stroke({ width: weight, color: ink, cap: 'round' })
        }
        view.addChild(link)
      }
      view.addChild(pill, label, ring, sel)
      let cues: WahCue[] | undefined
      if (n.wah || n.vibrato) {
        const below = L.yFor(midi) < pillH / 2 + (n.wah && n.vibrato ? 34 : 22)
        const result = techniqueMarks(n, n.wah ? n.duration * zoom : width, pillH, this.pal.ink, this.pal.bg, below)
        view.addChild(result.marks)
        if (n.wah) cues = result.cues
      }
      view.y = L.yFor(midi)
      view.visible = false
      this.notesLayer.addChild(view)
      this.sprites.push({ note: n, cues, slide, view, ring, sel, time: n.time, end: n.time + n.duration, midi, width })
    }
  }

  /* ---------- per frame ---------- */

  private frame() {
    if (!this.layout || !this.opts) return
    const t = this.getTime()
    const silentBefore = this.getSilentBefore() ?? -Infinity
    const { zoom, chart, loop, editing, selected, grid } = this.opts
    const w = this.app.screen.width
    const L = this.layout
    const xAt = (time: number) => this.hitX + (time - t) * zoom

    const playing = this.isPlaying()
    const practice = this.getPractice()
    const statuses = practice?.statuses ?? null
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 120)

    let active: NoteSprite | null = null
    let upcoming: NoteSprite | null = null
    for (let i = 0; i < this.sprites.length; i++) {
      const s = this.sprites[i]
      const x = xAt(s.time)
      const showingSlide = s.slide !== undefined && t < s.slide.end
      const visible = x < w && (x + s.width > this.hitX - 4 || showingSlide)
      s.view.visible = visible
      if (!visible) continue
      s.view.x = x
      const silent = s.time < silentBefore - 1e-6
      const isActive = !silent && t >= s.time && t < (s.slide?.end ?? s.end)
      if (s.cues) {
        const progress = (t - s.time) / s.note.duration
        const current = isActive && t < s.end ? Math.floor(progress * s.cues.length) : -1
        for (let j = 0; j < s.cues.length; j++) {
          const cue = s.cues[j]
          // Hold the current cue at the play line until its squeeze finishes.
          cue.symbol.visible = j >= current
          cue.symbol.x = j === current ? Math.max(cue.offset, this.hitX - x + 2) : cue.offset
          cue.dot.alpha = playing && j === current ? wahEnvelope(progress, s.note) : 0
        }
      }
      const status = statuses?.[i]
      s.ring.visible = status === 'hit'
      s.sel.visible = editing && selected === i
      if (this.opts.selecting && loop.a !== null && loop.b !== null) {
        s.view.alpha = s.time < loop.a || s.time >= loop.b ? 0.26 : 1
      } else if (editing) s.view.alpha = 1
      else if (practice?.waiting === i) s.view.alpha = pulse
      else if (status === 'miss') s.view.alpha = 0.2
      else if (status === 'hit') s.view.alpha = s.end < t ? 0.7 : 1
      else s.view.alpha = silent ? 0.2 : s.end < t && !showingSlide ? 0.35 : 1
      if (isActive) active = s
      if (!upcoming && s.time > t) upcoming = s
    }
    if (practice?.waiting !== null && practice?.waiting !== undefined) active = this.sprites[practice.waiting] ?? active

    // Bar lines and beats stay well below the play line, so the notes lead the eye.
    const spb = 60 / chart.bpm
    const beatsPerBar = chart.timeSignature[0] * (4 / chart.timeSignature[1])
    const { top, bottom } = L
    const g = this.bars.clear()
    const barAlpha = editing ? 0.5 : this.opts.highContrast ? 0.21 : 0.28
    const beatAlpha = editing ? 0.22 : this.opts.highContrast ? 0.055 : 0.08
    const firstBeat = Math.floor((t - this.hitX / zoom) / spb)
    const lastBeat = Math.ceil((t + (w - this.hitX) / zoom) / spb)
    for (let b = Math.max(0, firstBeat); b <= lastBeat; b++) {
      const x = xAt(b * spb)
      if (x < this.hitX) continue
      const isBar = Math.abs(b % beatsPerBar) < 1e-6
      g.moveTo(x, top).lineTo(x, bottom).stroke({ width: isBar ? 1.5 : 1, color: this.pal.bar, alpha: isBar ? barAlpha : beatAlpha })
    }
    // Editor grid: subdivisions between the beats.
    const step = gridStep(chart.bpm, grid)
    if (editing && step < spb - 1e-6) {
      const first = Math.max(0, Math.floor((t - this.hitX / zoom) / step))
      const last = Math.ceil((t + (w - this.hitX) / zoom) / step)
      for (let k = first; k <= last; k++) {
        const time = k * step
        if (Math.abs(time / spb - Math.round(time / spb)) < 1e-6) continue
        const x = xAt(time)
        if (x < this.hitX) continue
        g.moveTo(x, top).lineTo(x, bottom).stroke({ width: 1, color: this.pal.bar, alpha: 0.07 })
      }
    }

    // Editor: the row under the pointer, and its name on the stem.
    const band = this.hoverBand.clear()
    const m = editing ? this.hoverMidi : null
    this.hoverTag.visible = m !== null
    if (m !== null) {
      const y = L.yFor(m)
      const rowH = Math.max(6, Math.abs(L.yFor(m + 0.5) - L.yFor(m - 0.5)))
      const color = noteColor(m)
      band.rect(this.hitX, y - rowH / 2, w - this.hitX, rowH).fill({ color, alpha: 0.16 })
      const text = noteNameWithOctave(m, this.opts.naming)
      if (this.hoverTagText.text !== text) this.hoverTagText.text = text
      this.hoverTagText.tint = this.noteInk(m)
      const tagW = Math.max(this.hoverTagText.width + 10, 26)
      const cx = this.compact ? this.labelCol + this.stemW / 2 : this.labelCol / 2
      this.hoverTagBg.clear().roundRect(-tagW / 2, -9, tagW, 18, 9).fill({ color }).stroke({ width: 1.5, color: 0xffffff })
      this.hoverTag.position.set(cx, y)
    }

    // Loop region shading.
    const shade = this.loopShade.clear()
    if (loop.a !== null) {
      const xa = Math.max(this.hitX, xAt(loop.a))
      const xb = loop.b !== null ? Math.min(w, xAt(loop.b)) : w
      if (xb > xa) shade.rect(xa, top, xb - xa, bottom - top).fill({ color: this.pal.loop, alpha: 0.12 })
    }

    const now = performance.now()
    const hits = practice?.hits ?? 0
    if (hits > this.lastHits) this.happyUntil = now + 440
    if (!practice || hits < this.lastHits) this.happyUntil = 0
    this.lastHits = hits
    if (this.eyes && this.mouth && this.smile) {
      const wah = active?.note.wah && playing && t < active.end
      const happy = !wah && now < this.happyUntil
      this.smile.visible = happy
      this.eyes.visible = this.mouth.visible = !happy
      this.mouth.scale.y = wah && active
        ? 0.35 + 1.05 * wahOpening((t - active.time) / active.note.duration, active.note)
        : active && playing && practice?.waiting == null ? 1 : 0.24
      if (now > this.blinkAt + 150) this.blinkAt = now + 3500 + Math.random() * 3500
      const blink = !playing && !this.reducedMotion.matches && now >= this.blinkAt
      this.eyes.scale.y = blink ? Math.max(0.16, Math.abs(now - this.blinkAt - 75) / 75) : 1
    }

    // Hit indicator on the stem (like the half circle in the videos).
    const ind = this.indicator.clear()
    this.activeTag.visible = false
    if (active) {
      let y = L.yFor(active.midi)
      if (active.slide && t > active.slide.start) {
        const progress = (t - active.slide.start) / (active.slide.end - active.slide.start)
        y += active.slide.dy * slideProgress(progress, active.note.slideCurve)
      } else if (active.note.vibrato && !this.reducedMotion.matches) {
        const { hz, cents } = vibratoSettings(active.note)
        y += Math.sin((t - active.time) * hz * 2 * Math.PI) * Math.min(4, L.minGap * 0.25) * cents / 32
      }
      const cx = this.labelCol + this.stemW / 2
      if (this.compact) {
        const text = noteName(active.midi, this.opts.naming)
        if (this.activeTagText.text !== text) this.activeTagText.text = text
        this.activeTagText.tint = this.noteInk(active.midi)
        this.activeTagBg.clear().circle(0, 0, ACTIVE_R).fill({ color: noteColor(active.midi) }).stroke({ width: 2, color: 0xffffff })
        this.activeTag.position.set(cx, y)
        this.activeTag.visible = true
      } else {
        const r = Math.max(7, Math.min(15, L.pillH * 0.4))
        ind.circle(cx, y, r).fill({ color: noteColor(active.midi) }).stroke({ width: 2, color: 0xffffff })
      }
    }
    ind.moveTo(this.hitX, top).lineTo(this.hitX, bottom).stroke({ width: 3, color: this.pal.bar, alpha: 0.9 })

    // Keep the finger target visible before the lesson note reaches the line.
    if (this.opts.lesson && (active || upcoming)) {
      const target = active ?? upcoming!
      const x = this.labelCol + this.stemW / 2
      const y = L.yFor(target.midi)
      const radius = this.compact ? 16 : 20
      ind.circle(x, y, radius).stroke({ width: active ? 3 : 2, color: noteColor(target.midi) })
      if (active) ind.circle(x, y, radius + 5).stroke({ width: 2, color: noteColor(target.midi), alpha: 0.6 })
    }

    // What the mic hears: a ring on the stem (folded next to the target if octave-agnostic).
    if (practice && practice.detected !== null) {
      // Compare with the note on the line, or the one about to arrive (early hits count).
      const soon = upcoming && (upcoming.time - t) * zoom < 40 ? upcoming : null
      const ref = (active ?? soon)?.midi ?? null
      let heard = practice.detected
      if (ref !== null && !practice.settings.octaveStrict) heard = ref + pitchDistance(heard, ref, false)
      const onTarget = ref !== null && pitchMatches(practice.detected, ref, practice.settings)
      // Compact: just outside the label sitting on the stem.
      const r = this.compact ? ACTIVE_R + 5 : Math.max(9, Math.min(17, L.pillH * 0.48))
      const cx = this.labelCol + this.stemW / 2
      // Out of view: pin the ring to the edge with an arrow pointing where the pitch is.
      const lo = L.stemTop + r + 2
      const hi = Math.min(this.app.screen.height - 6, L.stemBottom) - r - 2
      const rawY = L.yFor(heard)
      const y = Math.max(lo, Math.min(hi, rawY))
      const color = onTarget ? HIT : 0xffffff
      ind.circle(cx, y, r).stroke({ width: 3, color })
      if (rawY < lo || rawY > hi) {
        const dir = rawY < lo ? -1 : 1
        const tip = y + dir * (r + 9)
        ind.poly([cx - 6, tip - dir * 7, cx + 6, tip - dir * 7, cx, tip]).fill({ color: 0xffffff }).stroke({ width: 1.5, color: this.pal.stem })
      } else {
        ind.moveTo(this.hitX, y).lineTo(this.hitX + 26, y).stroke({ width: 3, color: onTarget ? HIT : this.pal.bar })
      }
    }
  }

  /* ---------- editor hit testing (canvas coordinates) ---------- */

  /** X of the play line; the editor ignores clicks left of it (the stem). */
  get playLineX() {
    return this.hitX
  }

  /** Song time under x. */
  timeAt(x: number) {
    return this.getTime() + (x - this.hitX) / (this.opts?.zoom ?? 180)
  }

  /** Displayed (transposed) pitch nearest to y. */
  midiAt(y: number) {
    return this.layout ? midiAtY(this.layout, y) : 60
  }

  /** The note under (x, y), if any. */
  noteAt(x: number, y: number): NoteHit | null {
    const L = this.layout
    if (!L) return null
    const half = L.pillH / 2
    // A note's own pitch row counts too: rows can be taller than the pill.
    const rowMidi = midiAtY(L, y)
    // Topmost first (later notes are drawn above earlier ones).
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i]
      if (!s.view.visible) continue
      const x0 = s.view.x
      if (x < x0 - 2 || x > x0 + s.width + 2) continue
      if (Math.abs(y - s.view.y) > half && s.midi !== rowMidi) continue
      const grip = Math.min(10, s.width / 3)
      return { index: i, part: x >= x0 + s.width - grip ? 'end' : 'body' }
    }
    return null
  }

}
