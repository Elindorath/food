import * as z from 'zod'

const MAX_CLOCK_SKEW_MS = Temporal.Duration.from('PT24H').total('milliseconds')
// The first 48 bits of a UUIDv7, 12 hexadecimal digits, are a Unix timestamp in milliseconds.
const TIMESTAMP_DIGITS = 12
const HEXADECIMAL = 16

// Instant written in a UUIDv7 by its creator.
const instantOfUuidv7 = (id: string) => {
  return Temporal.Instant.fromEpochMilliseconds(timestampOf(id))
}

const timestampOf = (id: string) => {
  return Number.parseInt(id.replaceAll('-', '').slice(0, TIMESTAMP_DIGITS), HEXADECIMAL)
}

// Identifier a client proposes for an object it creates. An old timestamp is accepted: the object was created offline.
const clientIdSchema = z.uuidv7().refine((id) => {
  return timestampOf(id) <= Date.now() + MAX_CLOCK_SKEW_MS
}, 'Identifier timestamp is too far in the future')

export { clientIdSchema, instantOfUuidv7 }
