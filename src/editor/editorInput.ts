import { player } from '../audio/player'
import { addNote, deleteNote, gridStep, replaceNote, snapFloor, snapRound } from '../core/editor'
import type { Chart, ChartNote } from '../core/types'
import type { Railway } from '../render/railway'
import { activeRange } from '../core/profile'
import { activeProfile, useStore } from '../state/store'

/**
 * Keeps an edited pitch (as stored, before transposition) on the instrument:
 * within the active switch range, as heard after the current transposition.
 */
function playable(storedMidi: number): number {
  const s = useStore.getState()
  const r = activeRange(activeProfile(s))
  return Math.max(r.low - s.transpose, Math.min(r.high - s.transpose, storedMidi))
}

type Gesture =
  | { kind: 'move'; before: Chart; base: Chart; index: number; orig: ChartNote; grab: number; midi: number; moved: boolean }
  | { kind: 'resize'; before: Chart; base: Chart; index: number; orig: ChartNote }

/**
 * Pointer editing on the railway:
 * - click on empty space: new note on that grid cell and pitch (drag right to lengthen);
 * - drag a note: move it in time and pitch; drag its right edge: change its length;
 * - right-click a note: delete it; wheel: scroll in time.
 */
export function attachEditor(host: HTMLElement, getRailway: () => Railway | null): () => void {
  let gesture: Gesture | null = null

  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = host.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const active = () => useStore.getState().editing && getRailway() !== null

  function onDown(e: PointerEvent) {
    if (!active() || e.button !== 0) return
    const rw = getRailway()!
    const { x, y } = local(e)
    if (x < rw.playLineX) return
    e.preventDefault()
    host.setPointerCapture(e.pointerId)
    if (player.isPlaying) player.pause()

    const s = useStore.getState()
    const step = gridStep(s.chart.bpm, s.grid)
    const hit = rw.noteAt(x, y)
    if (hit) {
      const orig = s.chart.notes[hit.index]
      s.select(hit.index)
      if (hit.part === 'end') gesture = { kind: 'resize', before: s.chart, base: s.chart, index: hit.index, orig }
      else {
        gesture = { kind: 'move', before: s.chart, base: s.chart, index: hit.index, orig, grab: rw.timeAt(x) - orig.time, midi: orig.midi, moved: false }
        void player.previewNote(s.chart.notes, hit.index)
      }
      return
    }
    // New note on the clicked cell; dragging right lengthens it.
    const note = { midi: playable(rw.midiAt(y) - s.transpose), time: snapFloor(rw.timeAt(x), step), duration: step }
    const { notes, index } = addNote(s.chart.notes, note)
    const base = { ...s.chart, notes }
    s.previewEdit(base, index)
    gesture = { kind: 'resize', before: s.chart, base, index: index!, orig: note }
    void player.preview(note.midi)
  }

  function onMove(e: PointerEvent) {
    const rw = getRailway()
    if (!rw || !active()) return
    const { x, y } = local(e)
    if (!gesture) {
      const hit = x >= rw.playLineX ? rw.noteAt(x, y) : null
      host.style.cursor = !hit ? (x >= rw.playLineX ? 'crosshair' : '') : hit.part === 'end' ? 'ew-resize' : 'grab'
      // The row a click would add to (kept on the instrument, as the new note will be).
      const t = useStore.getState().transpose
      rw.setHover(x >= rw.playLineX ? playable(rw.midiAt(y) - t) + t : null)
      return
    }
    const s = useStore.getState()
    const step = gridStep(s.chart.bpm, s.grid)
    const g = gesture
    let note: ChartNote
    if (g.kind === 'resize') {
      const end = snapRound(rw.timeAt(x), step)
      note = { ...g.orig, duration: Math.max(step, end - g.orig.time) }
    } else {
      const time = snapRound(rw.timeAt(x) - g.grab, step)
      const midi = playable(rw.midiAt(y) - s.transpose)
      if (time === g.orig.time && midi === g.orig.midi && !g.moved) return
      g.moved = true
      if (midi !== g.midi) {
        g.midi = midi
        void player.preview(midi)
      }
      note = { ...g.orig, time, midi }
    }
    rw.setHover(note.midi + s.transpose)
    const { notes, index } = replaceNote(g.base.notes, g.index, note)
    s.previewEdit({ ...g.base, notes }, index)
  }

  function onUp(e: PointerEvent) {
    // Touch has no hover: the lit row only follows a drag.
    if (e.pointerType !== 'mouse') getRailway()?.setHover(null)
    if (!gesture) return
    const s = useStore.getState()
    s.commitEdit(s.chart, gesture.before)
    gesture = null
  }

  function onLeave() {
    if (!gesture) getRailway()?.setHover(null)
  }

  function onContext(e: MouseEvent) {
    if (!active()) return
    e.preventDefault()
    const rw = getRailway()!
    const { x, y } = local(e)
    const hit = rw.noteAt(x, y)
    if (!hit) return
    const s = useStore.getState()
    s.commitEdit({ ...s.chart, notes: deleteNote(s.chart.notes, hit.index) }, s.chart, null)
  }

  function onWheel(e: WheelEvent) {
    if (!active()) return
    e.preventDefault()
    const zoom = useStore.getState().zoom
    const px = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    player.seek(player.visualTime() + px / zoom)
  }

  host.addEventListener('pointerdown', onDown)
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerup', onUp)
  host.addEventListener('pointercancel', onUp)
  host.addEventListener('pointerleave', onLeave)
  host.addEventListener('contextmenu', onContext)
  host.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    host.removeEventListener('pointerdown', onDown)
    host.removeEventListener('pointermove', onMove)
    host.removeEventListener('pointerup', onUp)
    host.removeEventListener('pointercancel', onUp)
    host.removeEventListener('pointerleave', onLeave)
    host.removeEventListener('contextmenu', onContext)
    host.removeEventListener('wheel', onWheel)
    host.style.cursor = ''
    getRailway()?.setHover(null)
  }
}

/** Keyboard edits on the selected note. Returns true when the key was handled. */
export function editorKey(e: KeyboardEvent): boolean {
  const s = useStore.getState()
  if (!s.editing) return false
  const mod = e.metaKey || e.ctrlKey
  if (mod && (e.key === 'z' || e.key === 'Z')) {
    if (e.shiftKey) s.redo()
    else s.undo()
    return true
  }
  if (mod && (e.key === 'y' || e.key === 'Y')) {
    s.redo()
    return true
  }
  const i = s.selected
  if (i === null || !s.chart.notes[i]) return false
  if (e.key === 'Delete' || e.key === 'Backspace') {
    s.commitEdit({ ...s.chart, notes: deleteNote(s.chart.notes, i) }, s.chart, null)
    return true
  }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    // Moves the note on screen: up is lower pitch (low notes sit on top, like the stem).
    const n = s.chart.notes[i]
    const step = e.key === 'ArrowUp' ? -1 : 1
    const midi = n.midi + step
    // Stops at the range edge; a note already outside may still move back toward it.
    const outside = (m: number) => Math.abs(playable(m) - m)
    if (outside(midi) > 0 && outside(midi) >= outside(n.midi)) return true
    const { notes, index } = replaceNote(s.chart.notes, i, { ...n, midi })
    s.commitEdit({ ...s.chart, notes }, s.chart, index)
    void player.preview(midi)
    return true
  }
  if (e.key === 'Escape') {
    s.select(null)
    return true
  }
  return false
}
