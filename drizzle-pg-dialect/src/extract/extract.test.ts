import { sql } from 'drizzle-orm'
import { integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { subtract } from '../arithmetic/arithmetic.ts'
import { Decimal } from '../columns/decimal-columns.ts'
import { plainTime } from '../columns/temporal-columns.ts'
import { currentDate } from '../current-date/current-date.ts'
import { distinct } from '../distinct/distinct.ts'
import { now } from '../now/now.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { extract } from './extract.ts'

import type BigNumber from 'bignumber.js'

const shop = pgTable('shop', {
  id: integer().primaryKey(),
  opensAt: plainTime('opens_at').notNull(),
})

describe(extract, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a field of a timestamp',
        expression: extract('year', recipe.createdAt),
        parameters: [],
        text: 'extract(year from "recipe"."created_at")',
      },
      {
        name: 'a field of a timestamp with time zone in a time zone',
        expression: extract('hour', event.startsAt, 'Europe/Paris'),
        parameters: ['Europe/Paris'],
        text: 'extract(hour from "event"."starts_at" at time zone $1)',
      },
      {
        name: 'a field of a date',
        expression: extract('dow', event.day),
        parameters: [],
        text: 'extract(dow from "event"."day")',
      },
      {
        name: 'a field of a time',
        expression: extract('minute', shop.opensAt),
        parameters: [],
        text: 'extract(minute from "shop"."opens_at")',
      },
      {
        name: 'a field of an interval',
        expression: extract('epoch', event.length),
        parameters: [],
        text: 'extract(epoch from "event"."length")',
      },
      {
        name: 'a field of a registered expression',
        expression: extract('epoch', subtract(now(), event.startsAt)),
        parameters: [],
        text: 'extract(epoch from (now() - "event"."starts_at"))',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should reject a field unknown to PostgreSQL, as it is written in the SQL', () => {
      expect(() => {
        // @ts-expect-error: TS2345 because the field isn't one PostgreSQL knows
        return extract('year) from now(); --', now())
      }).toThrow(
        RangeError
      )
    })
  })

  describe('result', () => {
    it('should decode the numeric to a BigNumber, NULL when the source is', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['-3600', '1709.500000', null, '2024'],
      ])
        .select({
          offset: extract('timezone', event.startsAt),
          seconds: extract('epoch', event.length),
          weekday: extract('isodow', event.day),
          year: extract('year', now()),
        })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        offset: BigNumber;
        seconds: BigNumber | null;
        weekday: BigNumber | null;
        year: BigNumber;
      }>>()

      expect(rows).toStrictEqual([
        {
          offset: new Decimal(-3_600),
          seconds: new Decimal('1709.5'),
          weekday: null,
          year: new Decimal(2_024),
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept the fields of the type of the source', () => {
      const validExpressions = [
        extract('julian', currentDate()),
        extract('timezone_minute', now()),
        extract('microseconds', event.length),
        extract('epoch', shop.opensAt),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because `years` isn't a field
          return extract('years', recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because a date has no time of day
          return extract('hour', event.day)
        },
        () => {
          // @ts-expect-error: TS2345 because an interval has no day of the week
          return extract('dow', event.length)
        },
        () => {
          // @ts-expect-error: TS2345 because a time has no date
          return extract('day', shop.opensAt)
        },
        () => {
          // @ts-expect-error: TS2345 because a `Date` timestamp has no known time zone
          return extract('timezone', recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because a timestamp read in a time zone has no time zone
          return extract('timezone', event.startsAt, 'Europe/Paris')
        },
        () => {
          // @ts-expect-error: TS2345 because a time zone only applies to a timestamp with time zone
          return extract('day', event.day, 'Europe/Paris')
        },
        () => {
          // @ts-expect-error: TS2345 because numbers have no field
          return extract('year', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because the type of an untyped expression isn't known at runtime
          return extract('year', sql<Temporal.Instant>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return extract('year', distinct(recipe.createdAt))
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(10)
    })
  })
})
