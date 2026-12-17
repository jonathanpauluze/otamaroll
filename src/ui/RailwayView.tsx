import { useEffect, useRef } from 'react'
import { player } from '../audio/player'
import { activeRange } from '../core/profile'
import { Railway } from '../render/railway'
import { activeProfile, useStore } from '../state/store'

export function RailwayView() {
  const hostRef = useRef<HTMLDivElement>(null)
  const railwayRef = useRef<Railway | null>(null)
  const chart = useStore((s) => s.chart)
  const transpose = useStore((s) => s.transpose)
  const naming = useStore((s) => s.naming)
  const zoom = useStore((s) => s.zoom)
  const loopA = useStore((s) => s.loopA)
  const loopB = useStore((s) => s.loopB)
  const viewMode = useStore((s) => s.viewMode)
  const hideUnused = useStore((s) => s.hideUnused)
  const profile = useStore(activeProfile)
  const stemRange = activeRange(profile)
  const anchors = profile.anchors

  useEffect(() => {
    const railway = new Railway(
      () => player.visualTime(),
      () => player.countInEnd,
    )
    railwayRef.current = railway
    void railway.mount(hostRef.current!)
    return () => {
      railway.destroy()
      railwayRef.current = null
    }
  }, [])

  // Declared after the mount effect so it runs after it (also on first render).
  useEffect(() => {
    railwayRef.current?.update({
      chart,
      transpose,
      naming,
      zoom,
      loop: { a: loopA, b: loopB },
      viewMode,
      hideUnused,
      stemRange,
      anchors,
    })
  }, [chart, transpose, naming, zoom, loopA, loopB, viewMode, hideUnused, stemRange, anchors])

  return <div className="railway" ref={hostRef} />
}
