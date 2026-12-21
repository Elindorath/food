import { sql } from 'drizzle-orm'

import type { OperandKindOf, TemporalKind } from '../arithmetic/temporal.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { numericDecoder } from '../expression/expression.ts'
import type { ElementOf } from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Fields of the calendar, of `timestamp` and `date` sources. */
const dateFields = [
  'century',
  'day',
  'decade',
  'dow',
  'doy',
  'epoch',
  'isodow',
  'isoyear',
  'julian',
  'millennium',
  'month',
  'quarter',
  'week',
  'year',
] as const

/** Fields of the time of day, of `timestamp`, `time` and `interval` sources. */
const timeOfDayFields = [
  'hour',
  'minute',
  'second',
  'milliseconds',
  'microseconds',
] as const

/** Fields of the UTC offset, of `timestamp with time zone` sources only. */
const zoneFields = ['timezone', 'timezone_hour', 'timezone_minute'] as const

const extractFields: ReadonlySet<string> = new Set(Iterator.concat(dateFields, timeOfDayFields, zoneFields))

type DateField = typeof dateFields[number]

type ExtractField = DateField | TimeOfDayField | ZoneField

/**
 * `timestamp`, `date`, `time` or `interval` expression outside `distinct()`: a column, or an expression whose
 * PostgreSQL type is registered, such as `now()`.
 */
type ExtractSource<S> = S extends Distinct
  ? never
  : S extends SQLWrapper
    ? [OperandKindOf<S>] extends [never]
        ? never
        : [OperandKindOf<S>] extends [TemporalKind]
            ? S
            : never
    : never

/** Fields PostgreSQL extracts from each kind of source. */
type FieldsByKind = {
  date: DateField;
  interval:
    | Exclude<DateField, 'dow' | 'doy' | 'isodow' | 'isoyear' | 'julian' | 'week'>
    | TimeOfDayField;
  time: 'epoch' | TimeOfDayField;
  timestamp: DateField | TimeOfDayField;
}

/** Whether `S` is a `timestamp with time zone`, as its `Temporal.Instant` data tells. */
type IsZoned<S> = [NonNullable<ElementOf<S>>] extends [Temporal.Instant]
  ? true
  : false

type NullOf<S> = Extract<ElementOf<S>, null>

/** Fields PostgreSQL extracts from `S`. */
type SourceField<S> = OperandKindOf<S> extends infer Kind
  ? Kind extends keyof FieldsByKind
    ? (IsZoned<S> extends true ? ZoneField : never) | FieldsByKind[Kind]
    : never
  : never

type TimeOfDayField = typeof timeOfDayFields[number]

/** `timestamp with time zone` source, as its `Temporal.Instant` data tells. */
type ZonedSource<S> = IsZoned<S> extends true ? ExtractSource<S> : never

type ZoneField = typeof zoneFields[number]

/**
 * `extract(field from source)`, the value of `field` in `source`: a part of its date or time, such as `month`, or a
 * count, such as `epoch`, the number of seconds since 1970-01-01 00:00 UTC, or the length in seconds of an interval.
 *
 * `field` is written in the SQL, and must be one PostgreSQL extracts from the type of `source`. A
 * `timestamp with time zone` is read in the session `TimeZone`, or in `timeZone`, an IANA identifier sent as a
 * parameter: the time zone fields then don't apply.
 * The `numeric` value is decoded to a `BigNumber`, `NULL` when `source` is.
 *
 * @example
 * extract('year', t.createdAt) // extract(year from "t"."created_at")
 * extract('hour', t.startsAt, 'Europe/Paris') // extract(hour from "t"."starts_at" at time zone $1)
 * extract('epoch', t.length) // extract(epoch from "t"."length")
 */
function extract<S extends SQLWrapper>(
  field: SourceField<S>,
  source: ExtractSource<S>
): SQL<BigNumber | NullOf<S>>
function extract<S extends SQLWrapper>(
  field: DateField | TimeOfDayField,
  source: ZonedSource<S>,
  timeZone: string
): SQL<BigNumber | NullOf<S>>
function extract(
  field: ExtractField,
  source: SQLWrapper,
  timeZone?: string
): SQL {
  if (!extractFields.has(field)) {
    throw new RangeError(`extract has no field ${field}`)
  }

  const zonedSource = timeZone === undefined ? source : sql`${source} at time zone ${timeZone}`

  return sql`extract(${sql.raw(field)} from ${zonedSource})`.mapWith(
    numericDecoder
  )
}

export { extract }
export type { ExtractField }
