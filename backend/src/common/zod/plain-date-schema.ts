import * as z from 'zod'

// RFC 3339 `full-date`, the form of a local date in the API.
const plainDateSchema = z.iso.date().transform((value) => {
  return Temporal.PlainDate.from(value)
})

export { plainDateSchema }
