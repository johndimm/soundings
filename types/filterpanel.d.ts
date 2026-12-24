declare module 'filterpanel' {
  import { ComponentType } from 'react'

  interface FilterField {
    title: string
    field: string
    order?: string
    isList?: boolean
  }

  interface FilterPanelProps {
    originalArray: Record<string, unknown>[]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    callback: (filtered: any[]) => void
    query?: string
    filterFields?: FilterField[]
    searchFields?: string[]
    debug?: boolean
  }

  const FilterPanel: ComponentType<FilterPanelProps>
  export default FilterPanel
}
