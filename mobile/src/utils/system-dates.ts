/*
 * Conversions for the system APIs that work with `Date`, read in the device's time zone.
 */

const fromSystemDate = (date: Date) => {
  return date.toTemporalInstant().toZonedDateTimeISO(Temporal.Now.timeZoneId()).toPlainDate()
}

const toSystemDate = (date: Temporal.PlainDate | Temporal.PlainDateTime) => {
  // eslint-disable-next-line unicorn/prefer-temporal -- The system APIs take a `Date`
  return new Date(date.toZonedDateTime(Temporal.Now.timeZoneId()).epochMilliseconds)
}

export { fromSystemDate, toSystemDate }
