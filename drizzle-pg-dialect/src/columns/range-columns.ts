import { customType } from 'drizzle-orm/pg-core'

import { parameterEncoder } from '../parameter-encoder.ts'

import { formatInstant } from './temporal-columns.ts'

// Half-open `[start, end)`; `null` is an unbounded side.
class Range<T> {

  // Makes the class nominal: an object literal would type-check, then reach Postgres unencoded.
  // eslint-disable-next-line @typescript-eslint/no-unused-private-class-members -- Only its type is used.
  declare private readonly nominal: never

  public readonly end: T | null

  public readonly start: T | null

  public constructor(start: T | null, end: T | null) {
    this.start = start
    this.end = end
  }

}

// Postgres prints a range with its bounds, quoting those that contain spaces: `["2026-01-01 00:00:00+00",)`.
const POSTGRES_RANGE = /^(?<lower>[[(])"?(?<start>[^",]*)"?,"?(?<end>[^",]*)"?(?<upper>[\])])$/u

function formatRange<T>({ end, start }: Range<T>, formatBound: (bound: T) => string) {
  return `[${start === null ? '' : formatBound(start)},${end === null ? '' : formatBound(end)})`
}

function parseRange<T>(value: string, parseBound: (bound: string) => T): Range<T> {
  const groups = POSTGRES_RANGE.exec(value)?.groups

  if (!groups) {
    throw new RangeError(`Unsupported range "${value}": expected a non-empty range`)
  }

  const { end = '', lower, start = '', upper } = groups

  // An unbounded side is always printed as exclusive.
  if (upper !== ')' || (start !== '' && lower !== '[')) {
    throw new RangeError(`Range "${value}" is not half-open`)
  }

  return new Range(start === '' ? null : parseBound(start), end === '' ? null : parseBound(end))
}

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const plainDateRange = customType<{ data: Range<Temporal.PlainDate>; driverData: string; }>({
  dataType: () => {
    return 'daterange'
  },
  fromDriver: (value) => {
    return parseRange(value, (bound) => {
      return Temporal.PlainDate.from(bound)
    })
  },
  toDriver: (value) => {
    return formatRange(value, (bound) => {
      return bound.toString()
    })
  },
})

// Postgres stores microseconds: bounds are truncated first, so the stored value matches the in-memory one.
// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const instantRange = customType<{ data: Range<Temporal.Instant>; driverData: string; }>({
  dataType: () => {
    return 'tstzrange'
  },
  fromDriver: (value) => {
    return parseRange(value, (bound) => {
      return Temporal.Instant.from(bound)
    })
  },
  toDriver: (value) => {
    return formatRange(value, (bound) => {
      return formatInstant(bound)
    })
  },
})

// Bounds of the range columns above.
const rangeParameterEncoders = [
  parameterEncoder(Range<Temporal.Instant | Temporal.PlainDate>, (value) => {
    return formatRange(value, (bound) => {
      return bound instanceof Temporal.Instant ? formatInstant(bound) : bound.toString()
    })
  }),
]

export { instantRange, plainDateRange, Range, rangeParameterEncoders }
