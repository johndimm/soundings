'use client'

import React, { useState, useEffect, useRef, useMemo, forwardRef, useImperativeHandle } from 'react'

/** Dragging moves the handles at once; the list follows when they pause. */
const SETTLE_MS = 120

interface RangeFilterProps {
  title: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  /** Holds a number, or '' when unknown. */
  field: string
  /** Mostly later values: everything lower shares the first stop, so a few far-off ones don't squeeze the rest. */
  from: number
  callback: (mask: boolean[]) => void
  inputMasks: boolean[] | undefined
  /** The ends chosen before; null is open. */
  initial?: [number | null, number | null]
  onChoose?: (low: number | null, high: number | null) => void
}

export interface RangeFilterHandle {
  clear: () => void
}

const RangeFilter = forwardRef<RangeFilterHandle, RangeFilterProps>(
  ({ title, originalArray, field, from, callback, inputMasks, initial, onChoose }, ref) => {
    const values = useMemo(() => originalArray.map(r => Number(r[field]) || null), [originalArray, field])
    /** The slider covers what the other filters leave. */
    const { min, max, shared, counts } = useMemo(() => {
      const left = values.filter((v, i): v is number => v !== null && (!inputMasks?.length || inputMasks[i]))
      const [lowest, highest] = left.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity])
      const shared = lowest < from - 1 && left.filter(v => v >= from).length > left.length / 2
      const min = shared ? from - 1 : lowest
      const counts = new Array<number>(left.length ? highest - min + 1 : 0).fill(0)
      left.forEach(v => counts[Math.max(v, min) - min]++)
      return { min, max: highest, shared, counts }
    }, [values, inputMasks, from])
    // null: that end is open.
    const [low, setLow] = useState<number | null>(initial?.[0] ?? null)
    const [high, setHigh] = useState<number | null>(initial?.[1] ?? null)
    const within = (v: number) => Math.min(max, Math.max(min, v))
    const [lo, hi] = [within(low ?? min), within(high ?? max)]
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const maskFor = (l: number | null, h: number | null) =>
      values.map(v => (l === null && h === null) || (v !== null && v >= (l ?? -Infinity) && v <= (h ?? Infinity)))
    useEffect(() => {
      if (low !== null || high !== null) callback(maskFor(low, high))
      return () => clearTimeout(timer.current)
    }, [])

    useImperativeHandle(ref, () => ({
      clear() {
        clearTimeout(timer.current)
        setLow(null)
        setHigh(null)
        onChoose?.(null, null)
      },
    }))

    const move = (newLow: number | null, newHigh: number | null) => {
      setLow(newLow)
      setHigh(newHigh)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        callback(maskFor(newLow, newHigh))
        onChoose?.(newLow, newHigh)
      }, SETTLE_MS)
    }

    const chosen = low !== null || high !== null
    if (!counts.length && !chosen) return null

    // The shared first stop can be far taller than any single one.
    const tallest = Math.max(1, ...(shared ? counts.slice(1) : counts))
    const name = (stop: number) => (shared && stop <= min ? `before ${from}` : String(stop))
    const [first, last] = [low ?? min, high ?? max]
    const label =
      !counts.length ? `${low ?? ''}–${high ?? ''}`
        : first === last ? name(first)
          : shared && low === null ? (high === null ? 'all' : `up to ${high}`)
            : `${first}–${last}`
    const percent = (stop: number) => ((stop - min) / (max - min)) * 100

    return (
      <div className="fp_range">
        <h3>
          {title} <span className={`fp_range_label ${chosen ? 'fp_range_chosen' : ''}`}>{label}</span>
        </h3>
        {counts.length > 1 && (<>
        <svg className="fp_range_bars" viewBox={`0 0 ${counts.length} 100`} preserveAspectRatio="none" aria-hidden>
          {counts.map((n, i) => {
            const h = n ? Math.max(6, Math.min(100, (n / tallest) * 100)) : 0
            const on = i + min >= lo && i + min <= hi
            return <rect key={i} x={i} y={100 - h} width={0.8} height={h} fill={on ? '#818cf8' : '#d4d4d8'} />
          })}
        </svg>
        <div className="fp_range_slider">
          <div className="fp_range_track" />
          <div className="fp_range_track fp_range_on" style={{ left: `${percent(lo)}%`, right: `${100 - percent(hi)}%` }} />
          <input
            type="range" min={min} max={max} value={lo}
            aria-label={`${title} from`} aria-valuetext={name(lo)}
            // On top when both handles are at the right end, where only this one can move.
            style={{ zIndex: percent(lo) > 50 ? 2 : 1 }}
            onChange={e => { const v = Math.min(Number(e.target.value), hi); move(v <= min ? null : v, high) }}
          />
          <input
            type="range" min={min} max={max} value={hi}
            aria-label={`${title} to`} aria-valuetext={name(hi)}
            style={{ zIndex: 1 }}
            onChange={e => { const v = Math.max(Number(e.target.value), lo); move(low, v >= max ? null : v) }}
          />
        </div>
        </>)}
      </div>
    )
  },
)

RangeFilter.displayName = 'RangeFilter'

export default RangeFilter
