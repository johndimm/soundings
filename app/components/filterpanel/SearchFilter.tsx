'use client'

import React, { useState, useEffect } from 'react'

interface SearchFilterProps {
  title: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  originalArray: any[]
  callback: (mask: boolean[]) => void
  query: string
  searchFields: string[]
}

const SearchFilter = ({ title, originalArray, callback, query, searchFields }: SearchFilterProps) => {
  const [queryString, setQueryString] = useState(query)

  const exactMatch = (q: string) => {
    let searchMask: boolean[]
    if (q === '') {
      searchMask = originalArray.map(() => true)
    } else {
      const regex = new RegExp(q, 'i')
      searchMask = originalArray.map((val) => {
        for (let i = 0; i < searchFields.length; i++) {
          if (regex.test(val[searchFields[i]])) return true
        }
        return false
      })
      setQueryString(q)
    }
    callback(searchMask)
  }

  useEffect(() => {
    if (query && query.length > 0) {
      exactMatch(query)
    }
  }, [query])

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
      <h3>{title}</h3>
      <form onSubmit={(e) => newQuery(((e.target as HTMLFormElement)[0] as HTMLInputElement).value, e)}>
        <input id="inputQuery" type="text" name="query" defaultValue={queryString} />
        <span className="fp_clear_search" onClick={clearSearch}>
          X
        </span>
      </form>
    </div>
  )
}

export default SearchFilter
