const COLUMN_COUNT = 2

/** Half the column gap on the inner side of a cell, for a list that sizes its two columns itself. */
const columnGapPadding = (index: number, columnGap: number) => {
  return {
    paddingLeft: index % COLUMN_COUNT === 0 ? 0 : columnGap / COLUMN_COUNT,
    paddingRight: index % COLUMN_COUNT === 0 ? columnGap / COLUMN_COUNT : 0,
  }
}

/** Cell of a two-column grid: half the column gap on each inner side keeps every cell, a lone last one included, the same width. */
const twoColumnCell = (index: number, columnGap: number) => {
  return { ...columnGapPadding(index, columnGap), width: '50%' as const }
}

export { columnGapPadding, twoColumnCell }
