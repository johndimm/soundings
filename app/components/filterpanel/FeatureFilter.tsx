'use client'

import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react'

import { inEnglish, type Translate } from './translate'

const DEFAULT_NUM_USERS = 11
const MAX_CHECKBOXES = 150

interface FeatureFilterProps {
  title: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  field: string
  callback: (mask: boolean[]) => void
  inputMasks: boolean[] | undefined
  order: string
  isList?: boolean
  initialValue?: string | string[]
  /** Shown in this order instead of by how many there are. */
  values?: string[]
  /** Also lists what the other filters leave nothing of. */
  showEmpty?: boolean
  onChoose?: (values: string[]) => void
  translate?: Translate
  /** Its values are in other languages too, not only its title. */
  translated?: boolean
  /** Listed before the others, however many there are, and translated. */
  first?: string
  /** Its name was clicked, which leaves only that value ticked. */
  onOnly?: (value: string) => void
}

export interface FeatureFilterHandle {
  clear: () => void
  select: (value: string) => void
}

const FeatureFilter = forwardRef<FeatureFilterHandle, FeatureFilterProps>(
  ({ title, originalArray, field, callback, inputMasks, order, isList, initialValue, values, showEmpty, onChoose, translate = inEnglish, translated, first, onOnly }, ref) => {
    const [checkedBoxes, setCheckedBoxes] = useState<Record<string, boolean>>(
      () => Object.fromEntries([initialValue ?? []].flat().map(v => [v, true])),
    )
    const [showAll, setShowAll] = useState(false)

    useImperativeHandle(ref, () => ({
      clear() {
        setCheckedBoxes({})
        setShowAll(false)
      },
      select(value: string) {
        setCheckedBoxes({ [value]: true })
      },
    }))

    const truncateAt = (s: string, c: string) => {
      const loc = s.indexOf(c)
      if (loc !== -1) return s.substr(0, loc)
      return s
    }

    const updateCounts = () => {
      const c: Record<string, number> = {}

      const add = (v: string, by: number) => {
        c[v] = (c[v] ?? 0) + by
      }

      Object.keys(checkedBoxes).forEach((item) => {
        if (checkedBoxes[item]) c[item] = 0
      })

      originalArray
        .forEach((item, idx) => {
          const left = !inputMasks || inputMasks.length === 0 || inputMasks[idx]
          if (!left && !showEmpty) return
          if (field in item && [null, 'N/A', '', 'null'].indexOf(item[field]) === -1) {
            const v = item[field]
            if (typeof v !== 'object' && isList) {
              const parts = v.split(', ')
              parts.forEach((val: string) => {
                add(truncateAt(val, ' ('), left ? 1 : 0)
              })
            } else {
              add(v, left ? 1 : 0)
            }
          }
        })

      return c
    }

    const checkboxClicked = (e: React.ChangeEvent<HTMLInputElement>) => {
      setCheckedBoxes({ ...checkedBoxes, [e.currentTarget.name]: e.currentTarget.checked })
    }

    const selectOnly = (val: string) => {
      onOnly?.(val)
      setCheckedBoxes({ [val]: true })
    }

    const sortCategories = (ord: string, a: string, b: string, countsa: number, countsb: number) => {
      if (first && (a === first) !== (b === first)) return a === first ? -1 : 1
      if (ord === 'frequency') {
        if (countsb !== countsa) return countsb - countsa
      }
      const nameA = a.toLowerCase()
      const nameB = b.toLowerCase()
      if (nameA > nameB) return -1
      if (nameA < nameB) return 1
      return 0
    }

    useEffect(() => {
      const checkedCategories: string[] = []
      Object.keys(checkedBoxes).forEach((val) => {
        if (checkedBoxes[val]) checkedCategories.push(val)
      })

      const checkList = (val: string) => {
        const parts = val.split(', ')
        return parts.some((v) => checkedCategories.includes(truncateAt(v, ' (')))
      }

      const outputMask = originalArray.map((record) => {
        if (checkedCategories.length === 0) return true
        if (isList) return checkList(record[field] ?? '')
        return checkedCategories.includes(record[field])
      })

      callback(outputMask)
      onChoose?.(checkedCategories)
    }, [checkedBoxes, originalArray])

    let numPopulated = 0
    let numShown = 0
    const counts = updateCounts()

    const makeCheckbox = (val: string, idx: number) => {
      const count =
        counts[val] > 1 ? <span className="fp_feature_count">({counts[val]})</span> : null

      if (counts[val] !== 0) numPopulated++

      if (!showAll && idx >= DEFAULT_NUM_USERS && !checkedBoxes[val]) return null
      if (counts[val] !== 0) numShown++

      const label = translated || val === first ? translate(val) : val
      return (
        <div key={idx} className="fp_feature_row">
          <input
            type="checkbox"
            onChange={checkboxClicked}
            name={val}
            checked={val in checkedBoxes && checkedBoxes[val]}
          />
          <span
            className={`fp_pointer fp_feature_name ${counts[val] === 0 ? 'fp_none' : ''}`}
            title={label}
            onClick={() => selectOnly(val)}
          >
            {label || translate('None')}
          </span>
          {count}
        </div>
      )
    }

    let UI = Object.keys(counts)
      .sort((a, b) => values ? values.indexOf(a) - values.indexOf(b) : sortCategories(order, a, b, counts[a], counts[b]))
      .map((val, idx) => makeCheckbox(val, idx))

    const tooMany = Object.keys(counts).length > MAX_CHECKBOXES
    if (tooMany) {
      UI = Object.keys(checkedBoxes)
        .filter((el) => checkedBoxes[el])
        .map((val, idx) => makeCheckbox(val, idx))
    }

    if (UI.length === 0) return null

    const leftOver = numPopulated - (showAll ? DEFAULT_NUM_USERS : numShown)
    let moreLink = null
    if (leftOver > 0 && !tooMany)
      moreLink = showAll ? (
        <div className="fp_more_link" onClick={() => setShowAll(false)}>
          ... {translate('less')} ...
        </div>
      ) : (
        <div className="fp_more_link" onClick={() => setShowAll(true)}>
          ...{translate('{n} more', { n: leftOver })}...
        </div>
      )

    return (
      <div className="fp_feature_filter">
        <h3>{translate(title)}</h3>
        <div className="fp_options">{UI}</div>
        {moreLink}
      </div>
    )
  },
)

FeatureFilter.displayName = 'FeatureFilter'

export default FeatureFilter
