import { useEffect, useRef } from 'react'
import { player } from '../audio/player'
import { practice } from '../practice/practice'
import { activeRange } from '../core/profile'
import { Railway } from '../render/railway'
import { attachEditor } from '../editor/editorInput'
import { useDark } from './theme'
import { activeProfile, useStore } from '../state/store'

export function RailwayView() {
  const hostRef = useRef<HTMLDivElement>(null)
  const railwayRef = useRef<Railway | null>(null)
  const chart = useStore((s) => s.chart)
  const transpose = useStore((s) => s.transpose)
  const highContrast = useStore((s) => s.highContrast)
  const naming = useStore((s) => s.naming)
  const zoom = useStore((s) => s.zoom)
  const loopA = useStore((s) => s.loopA)
  const loopB = useStore((s) => s.loopB)
  const hideUnused = useStore((s) => s.hideUnused)
  const profile = useStore(activeProfile)
  const stemRange = activeRange(profile)
  const anchors = profile.anchors
  const editing = useStore((s) => s.editing)
  const grid = useStore((s) => s.grid)
  const selected = useStore((s) => s.selected)
  const dark = useDark()

  useEffect(() => {
    const railway = new Railway(
      () => player.visualTime(),
      () => player.isPlaying,
      () => player.countInEnd,
      () => {
        const snap = practice.snapshot
        if (!snap.listening) return null
        return { hits: snap.stats?.hits ?? 0, statuses: practice.statuses, detected: snap.detected, waiting: snap.waiting, octaveStrict: practice.octaveStrict }
      },
    )
    railwayRef.current = railway
    if (import.meta.env.DEV) (window as unknown as { __railway: Railway }).__railway = railway
    void railway.mount(hostRef.current!)
    const detach = attachEditor(hostRef.current!, () => railwayRef.current)
    return () => {
      detach()
      railway.destroy()
      railwayRef.current = null
    }
  }, [])

  // Declared after the mount effect so it runs after it (also on first render).
  useEffect(() => {
    railwayRef.current?.update({
      chart,
      transpose,
      highContrast,
      naming,
      zoom,
      loop: { a: loopA, b: loopB },
      hideUnused,
      stemRange,
      anchors,
      editing,
      grid,
      selected,
      dark,
    })
  }, [chart, transpose, highContrast, naming, zoom, loopA, loopB, hideUnused, stemRange, anchors, editing, grid, selected, dark])

  return <div className={editing ? 'railway editing' : 'railway'} ref={hostRef} />
}
