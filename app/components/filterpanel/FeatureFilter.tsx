'use client'

import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react'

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
  onChoose?: (values: string[]) => void
  /** The user took these values off; `kept` are still ticked. */
  onUnselect?: (removed: string[], kept: string[]) => void
}

export interface FeatureFilterHandle {
  clear: () => void
  select: (value: string) => void
  unselect: (values: Set<string>) => void
}

const FeatureFilter = forwardRef<FeatureFilterHandle, FeatureFilterProps>(
  ({ title, originalArray, field, callback, inputMasks, order, isList, initialValue, values, onChoose, onUnselect }, ref) => {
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
      unselect(values: Set<string>) {
        setCheckedBoxes(prev => Object.fromEntries(Object.entries(prev).filter(([v]) => !values.has(v))))
      },
    }))

    const truncateAt = (s: string, c: string) => {
      const loc = s.indexOf(c)
      if (loc !== -1) return s.substr(0, loc)
      return s
    }

    const updateCounts = () => {
      const c: Record<string, number> = {}

      const addOne = (v: string) => {
        if (v in c) c[v]++
        else c[v] = 1
      }

      Object.keys(checkedBoxes).forEach((item) => {
        if (checkedBoxes[item]) c[item] = 0
      })

      originalArray
        .filter((_e, idx) => !inputMasks || inputMasks.length === 0 || inputMasks[idx])
        .forEach((item) => {
          if (field in item && [null, 'N/A', '', 'null'].indexOf(item[field]) === -1) {
            const v = item[field]
            if (typeof v !== 'object' && isList) {
              const parts = v.split(', ')
              parts.forEach((val: string) => {
                addOne(truncateAt(val, ' ('))
              })
            } else {
              addOne(v)
            }
          }
        })

      return c
    }

    const change = (next: Record<string, boolean>) => {
      setCheckedBoxes(next)
      const removed = Object.keys(checkedBoxes).filter(v => checkedBoxes[v] && !next[v])
      if (removed.length > 0) onUnselect?.(removed, Object.keys(next).filter(v => next[v]))
    }

    const checkboxClicked = (e: React.ChangeEvent<HTMLInputElement>) => {
      change({ ...checkedBoxes, [e.currentTarget.name]: e.currentTarget.checked })
    }

    const selectOnly = (val: string) => {
      change({ [val]: true })
    }

    const sortCategories = (ord: string, a: string, b: string, countsa: number, countsb: number) => {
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
    }, [checkedBoxes])

    let numPopulated = 0
    let numShown = 0
    const counts = updateCounts()

    const makeCheckbox = (val: string, idx: number) => {
      const count =
        counts[val] > 1 ? <span className="fp_feature_count">({counts[val]})</span> : null

      if (counts[val] !== 0) numPopulated++

      if (!showAll && idx >= DEFAULT_NUM_USERS && !checkedBoxes[val]) return null
      if (counts[val] !== 0) numShown++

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
            title={val}
            onClick={() => selectOnly(val)}
          >
            {val || 'None'}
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
          ... less ...
        </div>
      ) : (
        <div className="fp_more_link" onClick={() => setShowAll(true)}>
          ...{leftOver} more...
        </div>
      )

    return (
      <div className="fp_feature_filter">
        <h3>{title}</h3>
        <div className="fp_options">{UI}</div>
        {moreLink}
      </div>
    )
  },
)

FeatureFilter.displayName = 'FeatureFilter'

export default FeatureFilter
