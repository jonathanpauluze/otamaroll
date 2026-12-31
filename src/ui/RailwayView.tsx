import { useLoopEditor } from '../state/loopEditor'
import { LoopSurface } from './LoopEditor'
import { t } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { player } from '../audio/player'
import { practice } from '../practice/practice'
import { activeRange } from '../core/profile'
import { Railway } from '../render/railway'
import { attachEditor } from '../editor/editorInput'
import { useDark } from './theme'
import { activeProfile, useStore } from '../state/store'

export function RailwayView() {
  const draft = useLoopEditor(s => s.draft)
  const [origin, setOrigin] = useState(0)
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
      () => useLoopEditor.getState().draft?.viewTime ?? player.visualTime(),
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
      loop: draft?.range ?? { a: loopA, b: loopB },
      selecting: !!draft,
      hideUnused,
      stemRange,
      anchors,
      editing,
      grid,
      selected,
      dark,
    })
  }, [chart, transpose, highContrast, naming, zoom, loopA, loopB, draft, hideUnused, stemRange, anchors, editing, grid, selected, dark])

  const selecting = !!draft
  useEffect(() => {
    if (!selecting) return
    let frame = 0
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setOrigin(railwayRef.current?.playLineX ?? 0))
    }
    const observer = new ResizeObserver(sync)
    observer.observe(hostRef.current!)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [selecting])

  return <>
    <div className={editing ? 'railway editing' : 'railway'} ref={hostRef} />
    {draft && <>
      <LoopSurface origin={origin} zoom={zoom} />
      <div className="loop-instruction" style={{ left: origin }}>{t.loopHint}</div>
    </>}
  </>
}
