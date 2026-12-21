import { customType } from 'drizzle-orm/pg-core'

import { parameterEncoder } from '../parameter-encoder.ts'

import type { Precision } from 'drizzle-orm/pg-core'

/*
 * The node-postgres driver hands these types to `fromDriver` as raw Postgres strings.
 * Postgres rounds to the column precision (6 by default, the microsecond): `toDriver` truncates first,
 * so the stored value matches the in-memory one.
 */

type PrecisionConfig = { precision?: Precision; }

function formatInstant(value: Temporal.Instant, precision?: Precision) {
  return value.round(truncation(precision)).toString()
}

function formatPlainTime(value: Temporal.PlainTime, precision?: Precision) {
  return value.round(truncation(precision)).toString()
}

function instant(name: string, { precision }: PrecisionConfig = {}) {
  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: Temporal.Instant; driverData: string; }>({
    dataType: () => {
      return `timestamp${withPrecision(precision)} with time zone`
    },
    fromDriver: (value) => {
      return Temporal.Instant.from(value)
    },
    toDriver: (value) => {
      return formatInstant(value, precision)
    },
  })(name)
}

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const plainDate = customType<{ data: Temporal.PlainDate; driverData: string; }>({
  dataType: () => {
    return 'date'
  },
  fromDriver: (value) => {
    return Temporal.PlainDate.from(value)
  },
  toDriver: (value) => {
    return value.toString()
  },
})

function plainTime(name: string, { precision }: PrecisionConfig = {}) {
  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: Temporal.PlainTime; driverData: string; }>({
    dataType: () => {
      return `time${withPrecision(precision)}`
    },
    fromDriver: (value) => {
      return Temporal.PlainTime.from(value)
    },
    toDriver: (value) => {
      return formatPlainTime(value, precision)
    },
  })(name)
}

function withFields(fields: string | undefined) {
  return fields === undefined ? '' : ` ${fields}`
}

function withPrecision(precision: Precision | undefined) {
  return precision === undefined ? '' : `(${precision})`
}

// Postgres keeps fractional seconds down to the microsecond: 6 digits, its default precision.
const MAX_PRECISION = 6

// Digits of a fraction of a second down to the millisecond
const MILLISECOND_DIGITS = 3

// Each digit of precision divides the truncation step by the base
const DECIMAL_BASE = 10n

const TRUNCATIONS = {
  0: { roundingIncrement: 1, smallestUnit: 'second' },
  1: { roundingIncrement: 100, smallestUnit: 'millisecond' },
  2: { roundingIncrement: 10, smallestUnit: 'millisecond' },
  3: { roundingIncrement: 1, smallestUnit: 'millisecond' },
  4: { roundingIncrement: 100, smallestUnit: 'microsecond' },
  5: { roundingIncrement: 10, smallestUnit: 'microsecond' },
  6: { roundingIncrement: 1, smallestUnit: 'microsecond' },
} as const

function truncation(precision: Precision = MAX_PRECISION) {
  return { ...TRUNCATIONS[precision], roundingMode: 'trunc' } as const
}

// IANA identifier (`Europe/Paris`): Temporal takes time zones as strings.
// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const timeZoneId = customType<{ data: string; driverData: string; }>({
  dataType: () => {
    return 'text'
  },
  toDriver: (value) => {
    return canonicalTimeZoneId(value)
  },
})

// Postgres truncates values below the lowest field, and only accepts a precision when the fields go down to seconds.
type DurationConfig =
  | {
    fields?: IntervalFieldsWithoutSeconds;
    precision?: never;
  }
  | {
    fields?: IntervalFieldsWithSeconds;
    precision?: Precision;
  }

type IntervalFieldsWithoutSeconds =
  | 'day'
  | 'day to hour'
  | 'day to minute'
  | 'hour'
  | 'hour to minute'
  | 'minute'
  | 'month'
  | 'year'
  | 'year to month'

type IntervalFieldsWithSeconds = 'day to second' | 'hour to second' | 'minute to second' | 'second'

function canonicalTimeZoneId(value: string) {
  // Throws on unknown identifiers and normalizes case (`europe/paris` → `Europe/Paris`).
  const { timeZoneId: canonicalId } = new Temporal.ZonedDateTime(0n, value)

  // Offsets are valid for Temporal but ignore daylight saving time.
  if ((/^[+-]/u).test(canonicalId)) {
    throw new RangeError(`Time zone "${value}" is an offset, expected an IANA identifier`)
  }

  return canonicalId
}

function duration(name: string, { fields, precision }: DurationConfig = {}) {
  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: Temporal.Duration; driverData: string; }>({
    dataType: () => {
      return `interval${withFields(fields)}${withPrecision(precision)}`
    },
    fromDriver: (value) => {
      return parsePostgresInterval(value)
    },
    toDriver: (value) => {
      return formatPostgresInterval(value, precision)
    },
  })(name)
}

// Output of the default `postgres` IntervalStyle, e.g. `-1 years -2 mons +3 days -04:05:06.789`.
// eslint-disable-next-line sonarjs/regex-complexity -- One optional group per field of the format, which a split would have to check in code.
const POSTGRES_INTERVAL = /^(?:(?<years>[+-]?\d+) years? ?)?(?:(?<months>[+-]?\d+) mons? ?)?(?:(?<days>[+-]?\d+) days? ?)?(?:(?<timeSign>[+-])?(?<hours>\d+):(?<minutes>\d{2}):(?<seconds>\d{2})(?:\.(?<fraction>\d{1,6}))?)?$/u

function parsePostgresInterval(value: string) {
  const groups = POSTGRES_INTERVAL.exec(value)?.groups

  if (!value || !groups) {
    throw new RangeError(`Unsupported interval "${value}": expected the "postgres" IntervalStyle output`)
  }

  const { days, fraction = '', hours, minutes, months, seconds, timeSign, years } = groups
  const sign = timeSign === '-' ? -1 : 1
  const microseconds = fraction.padEnd(MAX_PRECISION, '0')

  const fields = {
    days: Number(days ?? 0),
    hours: sign * Number(hours ?? 0),
    microseconds: sign * Number(microseconds.slice(MILLISECOND_DIGITS)),
    milliseconds: sign * Number(microseconds.slice(0, MILLISECOND_DIGITS)),
    minutes: sign * Number(minutes ?? 0),
    months: Number(months ?? 0),
    seconds: sign * Number(seconds ?? 0),
    years: Number(years ?? 0),
  }

  try {
    return Temporal.Duration.from(fields)
  } catch (error) {
    // Postgres allows fields with different signs (`1 mon -1 days`), Temporal does not.
    throw new RangeError(`Interval "${value}" cannot be represented as a Temporal.Duration`, { cause: error })
  }
}

const CALENDAR_UNITS = ['years', 'months', 'weeks', 'days'] as const

const TIME_UNITS = ['hours', 'microseconds', 'milliseconds', 'minutes', 'seconds'] as const

const MICROSECONDS_PER_UNIT: { readonly [Unit in typeof TIME_UNITS[number]]: bigint; } = {
  hours: 3_600_000_000n,
  microseconds: 1n,
  milliseconds: 1_000n,
  minutes: 60_000_000n,
  seconds: 1_000_000n,
}

/*
 * Postgres rejects a leading sign on ISO 8601 durations (`-P1D`), but accepts one signed number per unit.
 * The time part is sent as a single number of microseconds, so it can be truncated to the precision.
 */
function formatPostgresInterval(value: Temporal.Duration, precision: Precision = MAX_PRECISION) {
  const step = DECIMAL_BASE ** BigInt(MAX_PRECISION - precision)
  let time = 0n

  for (const unit of TIME_UNITS) {
    time += BigInt(value[unit]) * MICROSECONDS_PER_UNIT[unit]
  }

  // `%` keeps the sign of the dividend: this truncates toward zero.
  time -= time % step

  const parts = CALENDAR_UNITS.filter((unit) => {
    return value[unit] !== 0
  }).map((unit) => {
    return `${value[unit]} ${unit}`
  })

  if (time !== 0n) {
    parts.push(`${time} microseconds`)
  }

  return parts.length > 0 ? parts.join(' ') : '0 seconds'
}

const temporalParameterEncoders = [
  parameterEncoder(Temporal.Instant, (value) => {
    return formatInstant(value)
  }),
  parameterEncoder(Temporal.PlainDate, (value) => {
    return value.toString()
  }),
  parameterEncoder(Temporal.PlainTime, (value) => {
    return formatPlainTime(value)
  }),
  // Result of the `timestamp` SQL helpers, such as `date + time`.
  parameterEncoder(Temporal.PlainDateTime, (value) => {
    return value.toString({ smallestUnit: 'microsecond' })
  }),
  parameterEncoder(Temporal.Duration, (value) => {
    return formatPostgresInterval(value)
  }),
]

export { duration, formatInstant, formatPostgresInterval, instant, parsePostgresInterval, plainDate, plainTime, temporalParameterEncoders, timeZoneId }
