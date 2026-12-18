import { useEffect, useRef } from 'react'
import { player } from '../audio/player'
import { practice } from '../practice/practice'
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
  const hideUnused = useStore((s) => s.hideUnused)
  const profile = useStore(activeProfile)
  const stemRange = activeRange(profile)
  const anchors = profile.anchors

  useEffect(() => {
    const railway = new Railway(
      () => player.visualTime(),
      () => player.countInEnd,
      () => {
        const snap = practice.snapshot
        if (!snap.listening) return null
        return { statuses: practice.statuses, detected: snap.detected, waiting: snap.waiting, octaveStrict: practice.octaveStrict }
      },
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
      hideUnused,
      stemRange,
      anchors,
    })
  }, [chart, transpose, naming, zoom, loopA, loopB, hideUnused, stemRange, anchors])

  return <div className="railway" ref={hostRef} />
}
