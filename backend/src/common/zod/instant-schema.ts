import * as z from 'zod'

const FRACTIONAL_SECOND_DIGITS = 3

// RFC 3339 instant in UTC with milliseconds, the only form the API sends and accepts.
const instantSchema = z.iso.datetime({ precision: FRACTIONAL_SECOND_DIGITS })

const formatInstant = (instant: Temporal.Instant) => {
  return instant.toString({ fractionalSecondDigits: FRACTIONAL_SECOND_DIGITS })
}

const parseInstant = (value: string) => {
  return Temporal.Instant.from(value)
}

export { formatInstant, instantSchema, parseInstant }
