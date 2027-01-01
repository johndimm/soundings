'use client'

import React, { useState, useEffect, useRef, useMemo, forwardRef, useImperativeHandle } from 'react'

import { inEnglish, type Translate } from './translate'

/** Dragging moves the handles at once; the list follows at most this often. */
const FOLLOW_MS = 100
/** A click on the graph chooses this many years before and after. */
const AROUND = 5
/** A press that moves less than this many pixels is a click. */
const STILL = 4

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
  /** A value to point out on the graph. */
  mark?: number
  translate?: Translate
}

export interface RangeFilterHandle {
  clear: () => void
}

const RangeFilter = forwardRef<RangeFilterHandle, RangeFilterProps>(
  ({ title, originalArray, field, from, callback, inputMasks, initial, onChoose, mark, translate = inEnglish }, ref) => {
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
    /** The bar under the mouse, counted from the left. */
    const [pointed, setPointed] = useState<number | null>(null)
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const pending = useRef<[number | null, number | null]>([null, null])
    /** Where the pointer was pressed on the graph, until it moves away. */
    const pressed = useRef<number | null>(null)
    /** Where a drag of the whole range began. */
    const grabbed = useRef<{ x: number; lo: number; hi: number; perPixel: number } | null>(null)
    const maskFor = (l: number | null, h: number | null) =>
      values.map(v => (l === null && h === null) || (v !== null && v >= (l ?? -Infinity) && v <= (h ?? Infinity)))
    useEffect(() => {
      if (low !== null || high !== null) callback(maskFor(low, high))
      return () => {
        clearTimeout(timer.current)
        timer.current = undefined
      }
    }, [])

    useImperativeHandle(ref, () => ({
      clear() {
        clearTimeout(timer.current)
        timer.current = undefined
        setLow(null)
        setHigh(null)
        onChoose?.(null, null)
      },
    }))

    const move = (newLow: number | null, newHigh: number | null) => {
      setLow(newLow)
      setHigh(newHigh)
      pending.current = [newLow, newHigh]
      timer.current ??= setTimeout(() => {
        timer.current = undefined
        callback(maskFor(...pending.current))
        onChoose?.(...pending.current)
      }, FOLLOW_MS)
    }

    /** Slides both ends together, keeping the number of years. */
    const slide = (x: number) => {
      const start = grabbed.current
      if (!start) return
      const by = Math.max(min - start.lo, Math.min(max - start.hi, Math.round((x - start.x) * start.perPixel)))
      const [a, b] = [start.lo + by, start.hi + by]
      if (a !== lo || b !== hi) move(a <= min ? null : a, b >= max ? null : b)
    }

    const barAt = (e: React.PointerEvent) => {
      const box = e.currentTarget.getBoundingClientRect()
      return Math.max(0, Math.min(counts.length - 1, Math.floor(((e.clientX - box.left) / box.width) * counts.length)))
    }

    const chosen = low !== null || high !== null
    if (!counts.length && !chosen) return null

    // The shared first stop can be far taller than any single one.
    const tallest = Math.max(1, ...(shared ? counts.slice(1) : counts))
    const name = (stop: number) => (shared && stop <= min ? translate('before {year}', { year: from }) : String(stop))
    const [first, last] = [low ?? min, high ?? max]
    const label =
      !counts.length ? `${low ?? ''}–${high ?? ''}`
        : first === last ? name(first)
          : !chosen ? (shared ? translate('all') : translate('all, from {first} to {last}', { first, last }))
            // Also when what was chosen lies beyond all that is left.
            : low === null && (shared || last < min) ? translate('up to {year}', { year: high! })
              : high === null && first > max ? translate('from {year}', { year: low! })
                : `${first}–${last}`
    /** The bar to point out. What the other filters leave may start later or end earlier. */
    const marked = mark ? within(shared ? Math.max(mark, min) : mark) - min : null
    const markAt = marked === null ? 0 : ((marked + 0.4) / counts.length) * 100
    const percent = (stop: number) => ((stop - min) / (max - min)) * 100

    return (
      <div className="fp_range">
        <h3>
          {translate(title)} <span className={`fp_range_label ${chosen ? 'fp_range_chosen' : ''}`}>{label}</span>
          {chosen && (
            <button type="button" className="fp_range_all" onClick={() => move(null, null)}>
              {translate(`All ${title.toLowerCase()}s`)}
            </button>
          )}
        </h3>
        {counts.length > 1 && <div
          className="fp_range_area"
          onPointerMove={e => {
            if (pressed.current !== null && Math.abs(e.clientX - pressed.current) >= STILL) pressed.current = null
            if (e.pointerType === 'touch' || e.buttons) return setPointed(null)
            setPointed(barAt(e))
          }}
          onPointerDown={e => {
            setPointed(null)
            // The handles have clicks of their own.
            pressed.current = e.button === 0 && !(e.target instanceof HTMLInputElement) ? e.clientX : null
          }}
          onPointerUp={e => {
            if (pressed.current === null) return
            pressed.current = null
            const year = min + barAt(e)
            move(year - AROUND <= min ? null : year - AROUND, year + AROUND >= max ? null : year + AROUND)
          }}
          onPointerLeave={() => setPointed(null)}
        >
        {pointed !== null && pointed < counts.length && (
          <div
            className="fp_range_tip"
            // Over its bar, but never past the ends of the graph.
            style={{ left: `${((pointed + 0.4) / counts.length) * 100}%`, transform: `translate(-${((pointed + 0.4) / counts.length) * 100}%, -100%)` }}
          >
            <b>{name(pointed + min)}</b> {counts[pointed].toLocaleString()} {translate(counts[pointed] === 1 ? 'song' : 'songs')}
          </div>
        )}
        {(lo > min || hi < max) && (
          <div
            className="fp_range_grab"
            style={{ left: `${(percent(lo) + percent(hi)) / 2}%`, width: `${percent(hi) - percent(lo)}%` }}
            onPointerDown={e => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              const width = e.currentTarget.parentElement!.getBoundingClientRect().width
              grabbed.current = { x: e.clientX, lo, hi, perPixel: (max - min) / width }
            }}
            onPointerMove={e => slide(e.clientX)}
            onLostPointerCapture={() => { grabbed.current = null }}
          />
        )}
        {marked !== null && (
          <div className="fp_range_mark">
            <span style={{ left: `${markAt}%`, transform: `translateX(-${markAt}%)` }}>
              {!shared && mark! < min && '◀ '}♪ {mark}{mark! > max && ' ▶'}
            </span>
          </div>
        )}
        <svg className="fp_range_bars" viewBox={`0 0 ${counts.length} 100`} preserveAspectRatio="none" aria-hidden>
          {pointed !== null && <rect x={pointed} y={0} width={0.8} height={100} fill="#a1a1aa" opacity={0.35} />}
          {marked !== null && <rect x={marked} y={0} width={0.8} height={100} fill="#10b981" opacity={0.5} />}
          {counts.map((n, i) => {
            const h = n ? Math.max(6, Math.min(100, (n / tallest) * 100)) : 0
            const on = i + min >= lo && i + min <= hi && (high ?? max) >= min && (low ?? min) <= max
            return <rect key={i} x={i} y={100 - h} width={0.8} height={h} fill={i === marked ? '#34d399' : on ? '#818cf8' : '#d4d4d8'} />
          })}
        </svg>
        <div className="fp_range_slider">
          <div className="fp_range_track" />
          <div className="fp_range_track fp_range_on" style={{ left: `${percent(lo)}%`, right: `${100 - percent(hi)}%` }} />
          <input
            type="range" min={min} max={max} value={lo}
            aria-label={`${translate(title)}, ${translate('from')}`} aria-valuetext={name(lo)}
            // On top when both handles are at the right end, where only this one can move.
            style={{ zIndex: percent(lo) > 50 ? 2 : 1 }}
            onChange={e => { const v = Math.min(Number(e.target.value), hi); move(v <= min ? null : v, high) }}
          />
          <input
            type="range" min={min} max={max} value={hi}
            aria-label={`${translate(title)}, ${translate('to')}`} aria-valuetext={name(hi)}
            style={{ zIndex: 1 }}
            onChange={e => { const v = Math.max(Number(e.target.value), lo); move(low, v >= max ? null : v) }}
          />
        </div>
        </div>}
      </div>
    )
  },
)

RangeFilter.displayName = 'RangeFilter'

export default RangeFilter
