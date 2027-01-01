'use client'

import React, { useState, useEffect, createRef, useRef, useMemo } from 'react'
import FeatureFilter, { type FeatureFilterHandle } from './FeatureFilter'
import RangeFilter, { type RangeFilterHandle } from './RangeFilter'
import SearchFilter from './SearchFilter'
import { inEnglish, type Translate } from './translate'
import GlobalStyles from './GlobalStyles'

interface FilterField {
  title: string
  field: string
  order?: string
  isList?: boolean
  /** The broader field its values divide up, listed before it: a list isn't narrowed by what is ticked inside it. */
  within?: string
  /** Shown in this order instead of by how many there are. */
  values?: string[]
  /** Also lists what the other filters leave nothing of. */
  showEmpty?: boolean
  onChoose?: (values: string[]) => void
  /** A value listed before the others, however many there are, and put through `translate`. */
  first?: string
  /** Its values go through `translate` too, not only its title. */
  translated?: boolean
}

interface FilterPanelProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  callback: (filtered: any[]) => void
  query?: string
  filterFields: FilterField[]
  /** Without any there is no search row, and no clear button in it. */
  searchFields?: string[]
  /** A slider for a number field; values under `from` share its first stop. */
  rangeField?: {
    title: string; field: string; from: number
    initial?: [number | null, number | null]
    onChoose?: (low: number | null, high: number | null) => void
    mark?: number
  }
  debug?: boolean
  /** Puts titles and labels in another language. The choices reported stay as they are in the data. */
  translate?: Translate
  initialSelections?: Record<string, string | string[]>
  /** Rows that something outside the panel leaves; the others keep their choices, but don't count. */
  only?: boolean[]
}

const FilterPanel = ({ originalArray, callback, query = '', filterFields, searchFields, rangeField, debug, initialSelections, only, translate = inEnglish }: FilterPanelProps) => {
  const numFilters = filterFields.length + 2
  const searchIdx = filterFields.length
  const rangeIdx = searchIdx + 1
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
    for (let i = 0; i < numFilters; i++) masks.push(only ?? allIn)
    return masks
  })

  const masksForArray = useRef(originalArray)
  const shownOnly = useRef(only)
  useEffect(() => {
    // Filters report their initial selection before this runs; resetting on mount would discard it.
    if (masksForArray.current === originalArray) return
    masksForArray.current = originalArray
    shownOnly.current = only
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    outputMasksRef.current = masks
    setInputMasks(masks.map(() => only ?? allIn))
  }, [originalArray, numFilters, allIn, only])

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

  /** The fields that a field divides up, nearest first. */
  const ancestors = (idx: number): number[] => {
    const parent = filterFields.findIndex(f => f.field === filterFields[idx]?.within)
    return parent < 0 ? [] : [parent, ...ancestors(parent)]
  }

  /** Something ticked with nothing ticked inside it counts whole, also when there are ticks inside its neighbors. */
  const widened = (masks: boolean[][]) => {
    const wide = [...masks]
    filterFields.forEach((_f, idx) => {
      const above = ancestors(idx).find(a => masks[a].includes(false))
      if (above === undefined || !masks[idx].includes(false)) return
      const { field } = filterFields[above]
      const divided = new Set(originalArray.filter((_r, i) => masks[idx][i]).map(r => r[field]))
      wide[idx] = masks[idx].map((on, i) => on || (wide[above][i] && !divided.has(originalArray[i][field])))
    })
    return wide
  }

  const aggregateMasks = (sourceIdx: number, outputMask: boolean[]) => {
    if (masksForArray.current !== originalArray) {
      // The rows have changed: every filter reports again, one after the other.
      masksForArray.current = originalArray
      outputMasksRef.current = Array(numFilters).fill(allIn)
    }
    const om = outputMasksRef.current
    if (!om.length || om.length !== numFilters) return

    om[sourceIdx] = outputMask

    const masks = widened(om)
    const newInputMasks = masks.map((_mask, filterIdx) => {
      const others = masks.filter((_m, i) => i !== filterIdx && !ancestors(i).includes(filterIdx))
      return originalArray.map((_val, idx) => (!only || only[idx]) && others.every(m => m[idx]))
    })
    setInputMasks(newInputMasks)

    const filteredData = originalArray.filter((_val, idx) => (!only || only[idx]) && masks.every(m => m[idx]))
    callback(filteredData)
  }

  // What is left outside the panel has changed: the same choices, applied again.
  useEffect(() => {
    if (shownOnly.current === only) return
    shownOnly.current = only
    aggregateMasks(0, outputMasksRef.current[0])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the filters report their own changes
  }, [only])

  const clearInterface = (e: React.MouseEvent) => {
    e.preventDefault()
    const masks: boolean[][] = []
    for (let i = 0; i < numFilters; i++) masks.push(allIn)
    outputMasksRef.current = masks
    setInputMasks(masks.map(() => only ?? allIn))
    refs.forEach((ref) => ref.current?.clear())
    rangeRef.current?.clear()
  }

  /** A new search looks through everything, not only what was ticked before it; ticks made after it narrow it. */
  const search = (mask: boolean[], again = false) => {
    if (again) {
      // The same search in other rows, unless the clear button has ended it.
      aggregateMasks(searchIdx, outputMasksRef.current[searchIdx].includes(false) ? mask : allIn)
      return
    }
    if (mask.includes(false)) {
      filterFields.forEach((_f, idx) => { outputMasksRef.current[idx] = allIn })
      refs.forEach((ref) => ref.current?.clear())
    }
    aggregateMasks(searchIdx, mask)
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
          showEmpty={val.showEmpty}
          onChoose={val.onChoose}
          translate={translate}
          translated={val.translated}
          first={val.first}
          onOnly={(value) => {
            // What is ticked inside its neighbors would leave nothing of it.
            if (value === val.first) refs.forEach((r, i) => { if (ancestors(i).includes(idx)) r.current?.clear() })
          }}
          initialValue={initialSelections?.[val.field]}
        />
        {debugMasks}
      </div>
    )
  })

  return (
    <div className="fp_filter_panel">
      <GlobalStyles />
      {searchFields && <div className="fp_top_row">
        <SearchFilter
          title={translate('Search')}
          originalArray={originalArray}
          callback={search}
          query={query}
          searchFields={searchFields}
        />
        <div className="fp_clear_button" onClick={clearInterface}>
          {translate('clear')}
        </div>
      </div>}
      {rangeField && (
        <RangeFilter
          ref={rangeRef}
          {...rangeField}
          translate={translate}
          originalArray={originalArray}
          callback={(data) => aggregateMasks(rangeIdx, data)}
          inputMasks={inputMasks[rangeIdx]}
        />
      )}
      {filters}
    </div>
  )
}

export default FilterPanel
