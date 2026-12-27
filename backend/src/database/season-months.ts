const MONTHS_PER_YEAR = 12
const BIT_VALUES = 2

// Every month of the year, as `season_months` stores them.
const ALL_MONTHS = (BIT_VALUES ** MONTHS_PER_YEAR) - 1

// Months from `first` to `last` included, over the new year when `last` comes first in the year.
const monthRange = (first: number, last: number) => {
  const length = ((last - first + MONTHS_PER_YEAR) % MONTHS_PER_YEAR) + 1

  return Array.from({ length }, (_, index) => {
    return ((first - 1 + index) % MONTHS_PER_YEAR) + 1
  })
}

// `months`, from 1 for January to 12 for December, as `season_months` stores them: one bit per month, January the lowest.
const seasonMonthsOf = (months: number[]) => {
  return [...new Set(months)].reduce((bits, month) => {
    return bits + (BIT_VALUES ** (month - 1))
  }, 0)
}

export { ALL_MONTHS, monthRange, MONTHS_PER_YEAR, seasonMonthsOf }
