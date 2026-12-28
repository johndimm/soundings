'use client'

import React, { useState, useEffect, createRef, useRef, useMemo } from 'react'
import FeatureFilter, { type FeatureFilterHandle } from './FeatureFilter'
import RangeFilter, { type RangeFilterHandle } from './RangeFilter'
import SearchFilter from './SearchFilter'
import GlobalStyles from './GlobalStyles'

interface FilterField {
  title: string
  field: string
  order?: string
  isList?: boolean
  /** Shown in this order instead of by how many there are. */
  values?: string[]
  /** Shown in the box at the top, with the range. */
  boxed?: boolean
  onChoose?: (values: string[]) => void
}

interface FilterPanelProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  callback: (filtered: any[]) => void
  query: string
  filterFields: FilterField[]
  searchFields: string[]
  /** A slider for a number field; values under `from` share its first stop. */
  rangeField?: {
    title: string; field: string; from: number
    initial?: [number | null, number | null]
    onChoose?: (low: number | null, high: number | null) => void
  }
  /** What the box at the top is for, and whether it starts open. */
  box?: { title: string; note: string; open: boolean }
  debug?: boolean
  initialSelections?: Record<string, string | string[]>
}

const FilterPanel = ({ originalArray, callback, query, filterFields, searchFields, rangeField, box, debug, initialSelections }: FilterPanelProps) => {
  const numFilters = filterFields.length + 2
  const rangeRef = useRef<RangeFilterHandle>(null)
  const allIn = useMemo(() => originalArray.map(() => true), [originalArray])

  const refs = useMemo(
    () => Array(filterFields.length).fill(null).map(() => createRef<FeatureFilterHandle>()),
    [filterFields.length],
  )

  const outputMasksRef = useRef<boolean[][]>([])
  if (outputMasksRef.current.length !== numFilters) {
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    outputMasksRef.current = masks
  }

  const [inputMasks, setInputMasks] = useState<boolean[][]>(() => {
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    return masks
  })

  const masksForArray = useRef(originalArray)
  useEffect(() => {
    // Filters report their initial selection before this runs; resetting on mount would discard it.
    if (masksForArray.current === originalArray) return
    masksForArray.current = originalArray
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    outputMasksRef.current = masks
    setInputMasks(masks)
  }, [originalArray, numFilters, allIn])

  const initialApplied = useRef(Boolean(initialSelections))
  useEffect(() => {
    if (initialApplied.current || !initialSelections || !originalArray.length) return
    const entries = Object.entries(initialSelections)
    if (!entries.length) return
    let applied = false
    for (const [field, value] of entries) {
      const idx = filterFields.findIndex(f => f.field === field)
      if (idx >= 0 && refs[idx]?.current) {
        refs[idx].current!.select([value].flat()[0])
        applied = true
      }
    }
    if (applied) initialApplied.current = true
  }, [initialSelections, originalArray, filterFields, refs])

  const aggregateMasks = (sourceIdx: number, outputMask: boolean[]) => {
    const om = outputMasksRef.current
    if (!om.length || om.length !== numFilters) return

    om[sourceIdx] = outputMask

    const newInputMasks = om.map((_mask, filterIdx) => {
      return originalArray.map((_val, idx) => {
        for (let i = 0; i < om.length; i++) {
          if (i !== filterIdx && !om[i][idx]) return false
        }
        return true
      })
    })
    setInputMasks(newInputMasks)

    const filteredData = originalArray.filter((_val, idx) => {
      for (let i = 0; i < om.length; i++) {
        if (!om[i][idx]) return false
      }
      return true
    })
    callback(filteredData)
  }

  /** Filters go from broad to narrow: what was ticked under a value goes when the value does,
      unless it also belongs to another value that is still ticked. */
  const unselectBelow = (sourceIdx: number, removed: string[], kept: string[]) => {
    const source = filterFields[sourceIdx].field
    if (filterFields[sourceIdx].boxed) return
    filterFields.slice(sourceIdx + 1).forEach(({ field, boxed }, i) => {
      if (boxed) return
      const under = (values: string[]) =>
        new Set<string>(originalArray.filter(r => values.includes(r[source])).map(r => r[field]))
      const stillUnder = under(kept)
      refs[sourceIdx + 1 + i].current?.unselect(new Set([...under(removed)].filter(v => !stillUnder.has(v))))
    })
  }

  const clearInterface = (e: React.MouseEvent) => {
    e.preventDefault()
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    outputMasksRef.current = masks
    setInputMasks(masks)
    refs.forEach((ref) => ref.current?.clear())
    rangeRef.current?.clear()
  }

  const filters = filterFields.map((val, idx) => {
    const sortOrder = val.order ?? 'frequency'

    const debugMasks =
      idx < inputMasks.length && debug ? (
        <div className="fp_debug">
          in: {JSON.stringify(inputMasks[idx]).replace(/true/g, '1').replace(/false/g, '0')}
          <br />
          out: {JSON.stringify(outputMasksRef.current[idx]).replace(/true/g, '1').replace(/false/g, '0')}
        </div>
      ) : null

    return (
      <div key={idx}>
        <FeatureFilter
          title={val.title}
          ref={refs[idx]}
          originalArray={originalArray}
          field={val.field}
          order={sortOrder}
          callback={(data) => aggregateMasks(idx, data)}
          inputMasks={inputMasks[idx]}
          isList={val.isList}
          values={val.values}
          onChoose={val.onChoose}
          initialValue={initialSelections?.[val.field]}
          onUnselect={(removed, kept) => unselectBelow(idx, removed, kept)}
        />
        {debugMasks}
      </div>
    )
  })

  const searchIdx = filterFields.length
  const rangeIdx = searchIdx + 1

  return (
    <div className="fp_filter_panel">
      <GlobalStyles />
      <div className="fp_top_row">
        <SearchFilter
          title="Search"
          originalArray={originalArray}
          callback={(data) => aggregateMasks(searchIdx, data)}
          query={query}
          searchFields={searchFields}
        />
        <div className="fp_clear_button" onClick={clearInterface}>
          clear
        </div>
      </div>
      <details className="fp_box" open={box?.open ?? true}>
        <summary>{box?.title}</summary>
        <p className="fp_box_note">{box?.note}</p>
      {rangeField && (
        <RangeFilter
          ref={rangeRef}
          {...rangeField}
          originalArray={originalArray}
          callback={(data) => aggregateMasks(rangeIdx, data)}
          inputMasks={inputMasks[rangeIdx]}
        />
      )}
        {filters.filter((_f, i) => filterFields[i].boxed)}
      </details>
      {filters.filter((_f, i) => !filterFields[i].boxed)}
    </div>
  )
}

export default FilterPanel
