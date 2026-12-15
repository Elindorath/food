import * as z from 'zod'

/*
 * ISO 8601 duration, e.g. `PT1H30M`.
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
