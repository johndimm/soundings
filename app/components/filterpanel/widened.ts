type Field = { field: string; within?: string }

/** The fields that a field divides up, nearest first. */
export const ancestors = (fields: readonly Field[], idx: number): number[] => {
  const parent = fields.findIndex(f => f.field === fields[idx]?.within)
  return parent < 0 ? [] : [parent, ...ancestors(fields, parent)]
}

/** Something ticked with nothing ticked inside it counts whole, also when there are ticks inside its neighbors. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function widened(rows: any[], fields: readonly Field[], masks: boolean[][]): boolean[][] {
  const wide = [...masks]
  fields.forEach((_f, idx) => {
    const above = ancestors(fields, idx).find(a => masks[a].includes(false))
    if (above === undefined || !masks[idx].includes(false)) return
    const { field } = fields[above]
    const divided = new Set(rows.filter((_r, i) => masks[idx][i]).map(r => r[field]))
    wide[idx] = masks[idx].map((on, i) => on || (wide[above][i] && !divided.has(rows[i][field])))
  })
  return wide
}
