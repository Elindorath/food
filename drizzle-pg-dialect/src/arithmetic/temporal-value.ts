import { types } from 'node:util'

import BigNumber from 'bignumber.js'
import { sql } from 'drizzle-orm'

import { formatNumeric } from '../columns/decimal-columns.ts'
import { parsePostgresInterval } from '../columns/temporal-columns.ts'
import { textDecoder } from '../expression/expression.ts'
import type { Decoder } from '../expression/expression.ts'
import { intervalOf } from '../interval/interval.ts'

import type { SQLChunk } from 'drizzle-orm'

import type { OperandKind, TemporalKind, TemporalOperator } from './temporal.ts'

/** A date and time value as an operand: its kind, the parameter cast to its type, and the decoder of that type. */
type TemporalValue = {
  readonly chunk: SQLChunk;
  readonly decoder: Decoder<unknown>;
  readonly kind: TemporalKind;
}

const intervalDecoder = textDecoder(parsePostgresInterval)

const instantDecoder = textDecoder((text) => {
  return Temporal.Instant.from(text)
})

const dateDecoder = textDecoder((text) => {
  // eslint-disable-next-line unicorn/prefer-temporal -- An operand of a native `Date` column keeps its type.
  return new Date(Temporal.Instant.from(text).epochMilliseconds)
})

const plainDateTimeDecoder = textDecoder((text) => {
  return Temporal.PlainDateTime.from(text)
})

const plainDateDecoder = textDecoder((text) => {
  return Temporal.PlainDate.from(text)
})

const plainTimeDecoder = textDecoder((text) => {
  return Temporal.PlainTime.from(text)
})

/** `value` as a date and time operand without time zone, `undefined` for another value. */
function plainValue(value: unknown): TemporalValue | undefined {
  if (value instanceof Temporal.PlainDateTime) {
    return { chunk: sql`${value.toString()}::timestamp`, decoder: plainDateTimeDecoder, kind: 'timestamp' }
  }

  if (value instanceof Temporal.PlainDate) {
    return { chunk: sql`${value.toString()}::date`, decoder: plainDateDecoder, kind: 'date' }
  }

  return value instanceof Temporal.PlainTime
    ? { chunk: sql`${value.toString()}::time`, decoder: plainTimeDecoder, kind: 'time' }
    : undefined
}

/** `value` as a date and time operand, `undefined` for another value. */
function temporalValue(value: unknown): TemporalValue | undefined {
  if (value instanceof Temporal.Duration) {
    return { chunk: intervalOf(value), decoder: intervalDecoder, kind: 'interval' }
  }

  if (value instanceof Temporal.Instant) {
    return { chunk: sql`${value.toString()}::timestamptz`, decoder: instantDecoder, kind: 'timestamp' }
  }

  if (types.isDate(value)) {
    return { chunk: sql`${value.toISOString()}::timestamptz`, decoder: dateDecoder, kind: 'timestamp' }
  }

  return plainValue(value)
}

/** `value` as a parameter, encoded and cast to its PostgreSQL type: the other operand doesn't give it. */
function valueChunk(value: unknown, operator: TemporalOperator): SQLChunk {
  const temporal = temporalValue(value)

  if (temporal !== undefined) {
    return temporal.chunk
  }

  if (BigNumber.isBigNumber(value)) {
    return sql`${formatNumeric(value)}::numeric`
  }

  return (operator === '*' || operator === '/')
    ? sql`${value}::double precision`
    : sql`${value}::integer`
}

function valueKind(value: unknown): OperandKind | undefined {
  if (typeof value === 'number') {
    return 'integer'
  }

  return BigNumber.isBigNumber(value) ? 'number' : temporalValue(value)?.kind
}

export { intervalDecoder, plainDateTimeDecoder, temporalValue, valueChunk, valueKind }
