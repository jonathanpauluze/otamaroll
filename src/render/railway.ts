import { Application, BitmapText, Container, Graphics } from 'pixi.js'
import { classicLayout, mirrorLayout, type PitchLayout, type ViewMode } from '../core/layout'
import { noteColor, noteName, type NamingStyle } from '../core/pitch'
import type { Anchor } from '../core/profile'
import { noteRange, type Range } from '../core/transpose'
import type { Chart } from '../core/types'

export interface RailwayOptions {
  chart: Chart
  transpose: number
  naming: NamingStyle
  zoom: number
  loop: { a: number | null; b: number | null }
  viewMode: ViewMode
  hideUnused: boolean
  /** Active switch range of the instrument and its calibration (mirror mode). */
  stemRange: Range
  anchors: Anchor[]
}

interface NoteSprite {
  view: Container
  time: number
  end: number
  midi: number
  width: number
}

const BG = 0xf6f5f1
const LINE = 0x6b6b6b
const BAR = 0x3a3a3a
const OUT_OF_RANGE = 0xd12f2f
const STEM_W = 46
const LABEL_COL = 44
const MARGIN_Y = 24
const FONT = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'

const darker = (c: number, f = 0.78) =>
  (Math.round(((c >> 16) & 0xff) * f) << 16) | (Math.round(((c >> 8) & 0xff) * f) << 8) | Math.round((c & 0xff) * f)

const REBUILD_KEYS: (keyof RailwayOptions)[] = [
  'chart',
  'transpose',
  'naming',
  'zoom',
  'viewMode',
  'hideUnused',
  'stemRange',
  'anchors',
]

/**
 * Horizontal railway rendered with PixiJS. React only feeds options; the
 * per-frame work (moving notes) happens in the Pixi ticker using `getTime()`.
 */
export class Railway {
  private app = new Application()
  private ready = false
  private destroyed = false

  private staff = new Graphics()
  private bars = new Graphics()
  private loopShade = new Graphics()
  private notesLayer = new Container()
  private stemLayer = new Container()
  private indicator = new Graphics()
  private notesMask = new Graphics()

  private sprites: NoteSprite[] = []
  private layout: PitchLayout | null = null
  private opts: RailwayOptions | null = null
  private hitX = 0

  private getTime: () => number
  private getSilentBefore: () => number | null

  /** `getSilentBefore`: notes before this song time are dimmed (count-in from mid-song). */
  constructor(getTime: () => number, getSilentBefore: () => number | null = () => null) {
    this.getTime = getTime
    this.getSilentBefore = getSilentBefore
  }

  async mount(el: HTMLElement) {
    await this.app.init({
      resizeTo: el,
      background: BG,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    })
    if (this.destroyed) {
      this.app.destroy(true)
      return
    }
    el.appendChild(this.app.canvas)
    this.app.stage.addChild(this.loopShade, this.staff, this.bars, this.notesLayer, this.stemLayer, this.indicator, this.notesMask)
    this.notesLayer.mask = this.notesMask
    this.app.renderer.on('resize', () => this.rebuild())
    this.app.ticker.add(() => this.frame())
    this.ready = true
    this.rebuild()
  }

  destroy() {
    this.destroyed = true
    if (this.ready) this.app.destroy(true, { children: true })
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
    const { chart, transpose, viewMode, hideUnused, stemRange, anchors } = this.opts
    const w = this.app.screen.width
    const h = this.app.screen.height
    const used = hideUnused ? new Set(chart.notes.map((n) => n.midi + transpose)) : null

    const range = noteRange(chart.notes) ?? { low: 60, high: 72 }
    const songRange = { low: range.low + transpose, high: range.high + transpose }
    this.layout =
      viewMode === 'mirror'
        ? mirrorLayout(songRange, stemRange, anchors, MARGIN_Y, h - MARGIN_Y * 2, used)
        : classicLayout(songRange, MARGIN_Y, h - MARGIN_Y * 2, used)
    this.hitX = LABEL_COL + STEM_W + 8
    // Notes disappear into the stem: nothing is drawn left of its middle.
    const clipX = LABEL_COL + STEM_W / 2
    this.notesMask.clear().rect(clipX, 0, w - clipX, h).fill({ color: 0xffffff })
    this.drawStaff(w)
    this.drawStem()
    this.buildNotes()
  }

  private drawStaff(w: number) {
    const L = this.layout!
    const g = this.staff.clear()
    for (const line of L.lines) {
      const y = L.yFor(line.midi)
      g.moveTo(this.hitX, y).lineTo(w, y).stroke({ width: line.sharp ? 1 : 1.5, color: LINE, alpha: line.sharp ? 0.3 : 0.55 })
    }
  }

  private drawStem() {
    const L = this.layout!
    const naming = this.opts!.naming
    this.stemLayer.removeChildren().forEach((c) => c.destroy())
    const stemX = LABEL_COL
    const top = L.stemTop
    const bottom = Math.min(this.app.screen.height - 6, L.stemBottom)

    const body = new Graphics()
      .roundRect(stemX - 4, top - 8, STEM_W + 8, bottom - top + 16, 12)
      .fill({ color: 0xffffff })
      .stroke({ width: 1, color: 0xcfcfcf })
      .roundRect(stemX + 4, top, STEM_W - 8, bottom - top, (STEM_W - 8) / 2)
      .fill({ color: 0x2f2f33 })
    this.stemLayer.addChild(body)

    const r = Math.max(6, Math.min(13, L.minGap * 0.45))
    for (const line of L.lines) {
      const y = L.yFor(line.midi)
      const color = noteColor(line.midi)
      const dash = new Graphics()
      for (let x = stemX + 10; x < stemX + STEM_W - 10; x += 7) dash.moveTo(x, y).lineTo(x + 4, y)
      dash.stroke({ width: line.sharp ? 1 : 2, color })
      this.stemLayer.addChild(dash)
      if (line.sharp && r < 9) continue // no room for sharp labels on a tight stem
      const dot = new Graphics().circle(LABEL_COL / 2, y, r).fill({ color })
      const text = noteName(line.midi, naming)
      const label = new BitmapText({
        text,
        style: { fontFamily: FONT, fontSize: Math.max(7, Math.round(r * (text.length > 2 ? 0.75 : text.length > 1 ? 0.95 : 1.15))), fill: 0xffffff, fontWeight: 'bold' },
      })
      label.anchor.set(0.5)
      label.position.set(LABEL_COL / 2, y)
      this.stemLayer.addChild(dot, label)
    }
  }

  private buildNotes() {
    const L = this.layout!
    const { chart, transpose, naming, zoom } = this.opts!
    this.notesLayer.removeChildren().forEach((c) => c.destroy({ children: true }))
    this.sprites = []
    const pillH = L.pillH
    const fontSize = Math.round(pillH * 0.62)

    for (const n of chart.notes) {
      const midi = n.midi + transpose
      const color = noteColor(midi)
      const ok = L.inRange(midi)
      const width = Math.max(pillH, n.duration * zoom)
      const view = new Container()
      const pill = new Graphics()
        .roundRect(0, -pillH / 2, width, pillH, pillH / 2)
        .fill({ color })
        .stroke({ width: ok ? 2 : 3, color: ok ? darker(color) : OUT_OF_RANGE, alignment: 1 })
      const label = new BitmapText({
        text: noteName(midi, naming),
        style: { fontFamily: FONT, fontSize, fill: 0xffffff, fontWeight: 'bold' },
      })
      label.anchor.set(width <= pillH ? 0.5 : 0, 0.5)
      label.position.set(width <= pillH ? width / 2 : pillH * 0.38, 0)
      view.addChild(pill, label)
      view.y = L.yFor(midi)
      view.visible = false
      this.notesLayer.addChild(view)
      this.sprites.push({ view, time: n.time, end: n.time + n.duration, midi, width })
    }
  }

  /* ---------- per frame ---------- */

  private frame() {
    if (!this.layout || !this.opts) return
    const t = this.getTime()
    const silentBefore = this.getSilentBefore() ?? -Infinity
    const { zoom, chart, loop } = this.opts
    const w = this.app.screen.width
    const L = this.layout
    const xAt = (time: number) => this.hitX + (time - t) * zoom

    let active: NoteSprite | null = null
    for (const s of this.sprites) {
      const x = xAt(s.time)
      const visible = x < w && x + s.width > this.hitX - 4
      s.view.visible = visible
      if (!visible) continue
      s.view.x = x
      const silent = s.time < silentBefore - 1e-6
      const isActive = !silent && t >= s.time && t < s.end
      s.view.alpha = silent ? 0.2 : s.end < t ? 0.35 : 1
      if (isActive) active = s
    }

    // Bar lines (dark) and beats (light).
    const spb = 60 / chart.bpm
    const beatsPerBar = chart.timeSignature[0] * (4 / chart.timeSignature[1])
    const { top, bottom } = L
    const g = this.bars.clear()
    const firstBeat = Math.floor((t - this.hitX / zoom) / spb)
    const lastBeat = Math.ceil((t + (w - this.hitX) / zoom) / spb)
    for (let b = Math.max(0, firstBeat); b <= lastBeat; b++) {
      const x = xAt(b * spb)
      if (x < this.hitX) continue
      const isBar = Math.abs(b % beatsPerBar) < 1e-6
      g.moveTo(x, top).lineTo(x, bottom).stroke({ width: isBar ? 2 : 1, color: BAR, alpha: isBar ? 0.85 : 0.12 })
    }

    // Loop region shading.
    const shade = this.loopShade.clear()
    if (loop.a !== null) {
      const xa = Math.max(this.hitX, xAt(loop.a))
      const xb = loop.b !== null ? Math.min(w, xAt(loop.b)) : w
      if (xb > xa) shade.rect(xa, top, xb - xa, bottom - top).fill({ color: 0x7a9cff, alpha: 0.12 })
    }

    // Hit indicator on the stem (like the half circle in the videos).
    const ind = this.indicator.clear()
    if (active) {
      const y = L.yFor(active.midi)
      const r = Math.max(7, Math.min(15, L.pillH * 0.4))
      ind.circle(LABEL_COL + STEM_W / 2, y, r).fill({ color: noteColor(active.midi) }).stroke({ width: 2, color: 0xffffff })
    }
    ind.moveTo(this.hitX, top).lineTo(this.hitX, bottom).stroke({ width: 3, color: 0x2f2f33, alpha: 0.9 })
  }
}
