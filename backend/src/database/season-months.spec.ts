import { describe, expect, it } from 'vitest'

import { ALL_MONTHS, monthRange, seasonMonthsOf } from './season-months.ts'

describe('season months', () => {
  it.for([
    { name: 'January', bits: 1, months: [1] },
    { name: 'December', bits: 2_048, months: [12] },
    { name: 'repeated months, in any order', bits: 3, months: [2, 1, 2] },
    { name: 'the whole year', bits: ALL_MONTHS, months: monthRange(1, 12) },
  ])('should give a bit to each month of $name', ({ bits, months }) => {
    expect(seasonMonthsOf(months)).toBe(bits)
  })

  it.for([
    { name: 'within a year', first: 6, last: 9, months: [6, 7, 8, 9] },
    { name: 'over the new year', first: 11, last: 2, months: [11, 12, 1, 2] },
    { name: 'of a single month', first: 12, last: 12, months: [12] },
  ])('should list the months of a range $name', ({ first, last, months }) => {
    expect(monthRange(first, last)).toStrictEqual(months)
  })
})
