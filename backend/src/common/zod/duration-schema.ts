import * as z from 'zod'

const DAYS_PER_WEEK = 7

/*
 * ISO 8601 duration, e.g. `PT1H30M`, in the form an `interval` column reads it back: weeks counted in days, the time
 * balanced up to hours and truncated to the microsecond (`PT90M` gives `PT1H30M`).
 * Years and months are rejected: Postgres compares them approximately (1 month = 30 days).
 */
export const durationSchema = z
  .string()
  .transform((value, context) => {
    try {
      return Temporal.Duration.from(value)
    } catch {
      context.addIssue({ code: 'custom', message: 'Invalid ISO 8601 duration' })

      return z.NEVER
    }
  })
  .refine((value) => {
    return value.sign >= 0
  }, 'Duration must not be negative')
  .refine((value) => {
    return value.years === 0 && value.months === 0
  }, 'Duration must not use years or months')
  .transform((value) => {
    const time = value.with({ days: 0, weeks: 0 }).round({ largestUnit: 'hours', roundingMode: 'trunc', smallestUnit: 'microseconds' })

    return time.with({ days: value.days + (value.weeks * DAYS_PER_WEEK) })
  })
