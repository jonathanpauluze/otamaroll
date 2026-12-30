import { useMemo } from 'react'
import { noteColor } from '../core/pitch'
import { pitchDistance } from '../core/scoring'
import { t } from '../i18n'
import type { PracticeResult } from '../practice/practice'

const PX_PER_SEC = 48
const HEIGHT = 120
const PAD = 10
/** Voice samples further than this from any note are left out (between phrases). */
const NEAR = 0.5
/** A gap longer than this between samples breaks the line (slow phones sample sparsely). */
const BREAK = 0.4

/**
 * The whole song after a run: the notes (faded where missed) and a line with what
 * the mic heard over them, to see where the playing ran high or low.
 * Low notes on top, as on the railway.
 */
export function VoiceReview({ result }: { result: PracticeResult }) {
  const { targets, statuses, voice, octaveStrict } = result
  const view = useMemo(() => {
    if (!targets.length) return null
    let low = Infinity
    let high = -Infinity
    for (const n of targets) {
      low = Math.min(low, n.midi)
      high = Math.max(high, n.midi)
    }
    low -= 1.5
    high += 1.5
    const last = targets[targets.length - 1]
    const span = last.time + last.duration + 0.5
    const width = Math.ceil(span * PX_PER_SEC)
    const x = (time: number) => time * PX_PER_SEC
    const y = (midi: number) => PAD + ((Math.max(low, Math.min(high, midi)) - low) / (high - low)) * (HEIGHT - PAD * 2)
    const rowH = Math.max(4, Math.min(12, ((HEIGHT - PAD * 2) / (high - low)) * 0.8))

    // The voice, folded next to the nearest note when any octave counts.
    const paths: string[] = []
    let d = ''
    let lastT = -Infinity
    let j = 0
    for (const v of voice) {
      while (j < targets.length - 1 && targets[j].time + targets[j].duration < v.t) j++
      const near = [targets[j - 1], targets[j], targets[j + 1]].filter(Boolean)
      let ref: number | null = null
      let best = NEAR
      for (const n of near) {
        const dist = v.t < n.time ? n.time - v.t : v.t > n.time + n.duration ? v.t - n.time - n.duration : 0
        if (dist <= best) {
          best = dist
          ref = n.midi
        }
      }
      if (v.midi === null || ref === null) {
        if (d) paths.push(d)
        d = ''
        continue
      }
      const m = octaveStrict ? v.midi : ref + pitchDistance(v.midi, ref, false)
      const pt = `${x(v.t).toFixed(1)},${y(m).toFixed(1)}`
      if (!d || v.t - lastT > BREAK) {
        if (d) paths.push(d)
        d = `M${pt}`
      } else {
        d += `L${pt}`
      }
      lastT = v.t
    }
    if (d) paths.push(d)
    return { width, x, y, rowH, paths }
  }, [targets, voice, octaveStrict])

  if (!view) return null
  const { width, x, y, rowH, paths } = view
  return (
    <figure className="review">
      <figcaption>
        <span>{t.review}</span>
        <span className="review-legend">
          <i className="lg-voice" /> {t.reviewVoice}
          <i className="lg-miss" /> {t.reviewMiss}
        </span>
      </figcaption>
      <div className="review-scroll">
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {targets.map((n, i) => {
            const miss = statuses[i] === 'miss'
            const hit = statuses[i] === 'hit'
            return (
              <rect
                key={i}
                x={x(n.time)}
                y={y(n.midi) - rowH / 2}
                width={Math.max(rowH, n.duration * PX_PER_SEC - 2)}
                height={rowH}
                rx={rowH / 2}
                fill={`#${noteColor(n.midi).toString(16).padStart(6, '0')}`}
                fillOpacity={hit ? 0.9 : miss ? 0.25 : 0.15}
                className={miss ? 'rv-miss' : undefined}
              />
            )
          })}
          {paths.map((p, i) => (
            <path key={i} d={p} className="rv-voice" />
          ))}
        </svg>
      </div>
    </figure>
  )
}
