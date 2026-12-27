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
  /** Everything lower shares the first stop, so a few far-off values don't squeeze the rest. */
  from: number
  callback: (mask: boolean[]) => void
  inputMasks: boolean[] | undefined
}

export interface RangeFilterHandle {
  clear: () => void
}

const RangeFilter = forwardRef<RangeFilterHandle, RangeFilterProps>(
  ({ title, originalArray, field, from, callback, inputMasks }, ref) => {
    const min = from - 1
    /** Each record's stop on the slider, or null when its value is unknown. */
    const stops = useMemo(
      () => originalArray.map(r => (Number(r[field]) ? Math.max(min, Number(r[field])) : null)),
      [originalArray, field, min],
    )
    const max = useMemo(() => stops.reduce<number>((a, s) => Math.max(a, s ?? a), from), [stops, from])
    // null: that end is open.
    const [low, setLow] = useState<number | null>(null)
    const [high, setHigh] = useState<number | null>(null)
    const [lo, hi] = [low ?? min, high ?? max]
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    useEffect(() => () => clearTimeout(timer.current), [])

    useImperativeHandle(ref, () => ({
      clear() {
        clearTimeout(timer.current)
        setLow(null)
        setHigh(null)
      },
    }))

    const move = (newLo: number, newHi: number) => {
      setLow(newLo <= min ? null : newLo)
      setHigh(newHi >= max ? null : newHi)
      clearTimeout(timer.current)
      const all = newLo <= min && newHi >= max
      timer.current = setTimeout(
        () => callback(stops.map(s => all || (s !== null && s >= newLo && s <= newHi))),
        SETTLE_MS,
      )
    }

    const counts = useMemo(() => {
      const c = new Array<number>(max - min + 1).fill(0)
      stops.forEach((s, i) => {
        if (s !== null && (!inputMasks?.length || inputMasks[i])) c[s - min]++
      })
      return c
    }, [stops, inputMasks, min, max])
    // The shared first stop can be far taller than any single one.
    const tallest = Math.max(1, ...counts.slice(1))

    const name = (stop: number) => (stop <= min ? `before ${from}` : String(stop))
    const label =
      low === null && high === null ? 'all'
        : lo === hi ? name(lo)
          : low === null ? `up to ${hi}`
            : `${lo}–${hi}`
    const percent = (stop: number) => ((stop - min) / (max - min)) * 100

    return (
      <div className="fp_range">
        <h3>
          {title} <span className="fp_range_label">{label}</span>
        </h3>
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
            onChange={e => move(Math.min(Number(e.target.value), hi), hi)}
          />
          <input
            type="range" min={min} max={max} value={hi}
            aria-label={`${title} to`} aria-valuetext={name(hi)}
            style={{ zIndex: 1 }}
            onChange={e => move(lo, Math.max(Number(e.target.value), lo))}
          />
        </div>
      </div>
    )
  },
)

RangeFilter.displayName = 'RangeFilter'

export default RangeFilter
