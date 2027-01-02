'use client'

import React, { useState, useEffect, useRef } from 'react'

interface SearchFilterProps {
  title: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  /** `keepsTicks`: nobody searched just now; the panel opened with it, or the rows have changed. */
  callback: (mask: boolean[], query: string, keepsTicks?: boolean) => void
  query: string
  searchFields: string[]
}

const LETTERS: Record<string, string> = { ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '‐': '-' }

/** As people type it: without accents, and with plain quotes and dashes. */
export const plain = (text: unknown) =>
  String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[øæœßłđðþı’‘“”–‐]/g, c => LETTERS[c])

const SearchFilter = ({ title, originalArray, callback, query, searchFields }: SearchFilterProps) => {
  const [queryString, setQueryString] = useState(query)

  const exactMatch = (q: string, keepsTicks = false) => {
    let searchMask: boolean[]
    if (q === '') {
      searchMask = originalArray.map(() => true)
    } else {
      const wanted = plain(q).trim()
      searchMask = originalArray.map((val) => {
        for (let i = 0; i < searchFields.length; i++) {
          if (plain(val[searchFields[i]]).includes(wanted)) return true
        }
        return false
      })
      setQueryString(q)
    }
    callback(searchMask, q, keepsTicks)
  }

  useEffect(() => {
    if (query && query.length > 0) {
      exactMatch(query, true)
    }
  }, [query])

  const rows = useRef(originalArray)
  useEffect(() => {
    if (rows.current === originalArray) return
    rows.current = originalArray
    exactMatch(queryString, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new search reports itself
  }, [originalArray])

  const newQuery = (q: string, e: React.FormEvent) => {
    setQueryString(q)
    exactMatch(q)
    e.preventDefault()
  }

  const clearSearch = (e: React.MouseEvent) => {
    newQuery('', e as unknown as React.FormEvent)
    const el = document.getElementById('inputQuery') as HTMLInputElement
    if (el) el.value = ''
  }

  return (
    <div className="fp_feature_filter">
      <form onSubmit={(e) => newQuery(((e.target as HTMLFormElement)[0] as HTMLInputElement).value, e)}>
        <input id="inputQuery" type="text" name="query" defaultValue={queryString} placeholder={title} />
        <span className="fp_clear_search" onClick={clearSearch}>
          X
        </span>
      </form>
    </div>
  )
}

export default SearchFilter
