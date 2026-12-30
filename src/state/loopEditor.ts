import { create } from 'zustand'
import { player } from '../audio/player'
import { noteSpans, selectSpan, type Selection } from '../core/loopSelection'
import { useStore } from './store'

interface Draft {
  spans: Selection[]
  range: Selection
  viewTime: number
  resume: boolean
}

// Dragging never seeks the audio clock or writes the chart to local storage.
export const useLoopEditor = create<{ draft: Draft | null }>(() => ({ draft: null }))

export function beginSelection() {
  const s = useStore.getState()
  if (s.editing || !s.chart.notes.length) return
  const resume = player.isPlaying
  player.pause()
  s.setSettingsOpen(false)
  const spans = noteSpans(s.chart.notes)
  const start = s.loopA ?? Math.max(0, Math.min(player.visualTime(), player.duration - 1))
  const range = s.loopB !== null && s.loopA !== null
    ? { a: s.loopA, b: s.loopB }
    : selectSpan(spans, start, start + 1)
  useLoopEditor.setState({ draft: { spans, range, resume, viewTime: Math.max(0, range.a - 0.35) } })
}

export function playSelection(range: Selection) {
  player.pause()
  const s = useStore.getState()
  s.setSettingsOpen(false)
  s.setLoopA(range.a)
  s.setLoopB(range.b)
  useLoopEditor.setState({ draft: null })
  player.seek(range.a)
  void player.play({ countIn: false })
}

export function cancelSelection() {
  const resume = useLoopEditor.getState().draft?.resume
  useLoopEditor.setState({ draft: null })
  if (resume) void player.play({ countIn: false })
}
