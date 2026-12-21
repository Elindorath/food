const COLUMN_COUNT = 2

/** Cell of a two-column grid: half the column gap on each inner side keeps every cell, a lone last one included, the same width. */
export const twoColumnCell = (index: number, columnGap: number) => {
  return {
    paddingLeft: index % COLUMN_COUNT === 0 ? 0 : columnGap / COLUMN_COUNT,
    paddingRight: index % COLUMN_COUNT === 0 ? columnGap / COLUMN_COUNT : 0,
    width: '50%' as const,
  }
}
