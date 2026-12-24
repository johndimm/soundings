'use client'

import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react'

const DEFAULT_NUM_USERS = 11
const MAXCHAR_CATEGORY = 20
const MAX_CHECKBOXES = 150

function shorten(str: string, maxLen: number, separator = ' ') {
  if (str.length <= maxLen) return str
  return str.substr(0, str.lastIndexOf(separator, maxLen)) + ' . . .'
}

interface FeatureFilterProps {
  title: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  field: string
  callback: (mask: boolean[]) => void
  inputMasks: boolean[] | undefined
  order: string
  isList?: boolean
  onPlayValue?: (value: string) => void
}

export interface FeatureFilterHandle {
  clear: () => void
  select: (value: string) => void
}

const FeatureFilter = forwardRef<FeatureFilterHandle, FeatureFilterProps>(
  ({ title, originalArray, field, callback, inputMasks, order, isList, onPlayValue }, ref) => {
    const [checkedBoxes, setCheckedBoxes] = useState<Record<string, boolean>>({})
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

    const checkboxClicked = (e: React.ChangeEvent<HTMLInputElement>) => {
      setCheckedBoxes({
        ...checkedBoxes,
        [e.currentTarget.name]: e.currentTarget.checked,
      })
    }

    const selectOnly = (val: string) => {
      setCheckedBoxes({ [val]: true })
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
        if (isList) return checkList(record[field])
        return checkedCategories.includes(record[field])
      })

      callback(outputMask)
    }, [checkedBoxes])

    let numPopulated = 0
    const counts = updateCounts()

    const makeCheckbox = (val: string, idx: number) => {
      let short = shorten(val, MAXCHAR_CATEGORY)
      if (short.length === 0) short = 'None'

      const count =
        counts[val] > 1 ? <span className="fp_feature_count">({counts[val]})</span> : null

      if (counts[val] !== 0) numPopulated++

      const color = counts[val] === 0 ? '#AAAAAA' : 'black'

      if (!showAll && idx >= DEFAULT_NUM_USERS) return null

      return (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          <input
            type="checkbox"
            style={{ flexShrink: 0 }}
            onChange={checkboxClicked}
            name={val}
            checked={val in checkedBoxes && checkedBoxes[val]}
          />
          {onPlayValue && counts[val] > 0 && (
            <span
              className="fp_pointer"
              title={`Play ${val}`}
              style={{ color: '#6366f1', fontSize: '10px', flexShrink: 0 }}
              onClick={(e) => { e.stopPropagation(); onPlayValue(val) }}
            >&#9654;</span>
          )}
          <span
            className="fp_pointer"
            title={val}
            style={{ color }}
            onClick={() => selectOnly(val)}
          >
            {short} {count}
          </span>
        </div>
      )
    }

    let UI = Object.keys(counts)
      .sort((a, b) => sortCategories(order, a, b, counts[a], counts[b]))
      .map((val, idx) => makeCheckbox(val, idx))

    const tooMany = Object.keys(counts).length > MAX_CHECKBOXES
    if (tooMany) {
      UI = Object.keys(checkedBoxes)
        .filter((el) => checkedBoxes[el])
        .map((val, idx) => makeCheckbox(val, idx))
    }

    if (UI.length === 0) return null

    const leftOver = numPopulated - DEFAULT_NUM_USERS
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
        {UI}
        {moreLink}
      </div>
    )
  },
)

FeatureFilter.displayName = 'FeatureFilter'

export default FeatureFilter
