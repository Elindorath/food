import { sql } from 'drizzle-orm'
import { integer, numeric, pgTable, real } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { add, subtract } from '../arithmetic/arithmetic.ts'
import { gt } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { now } from '../now/now.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { intervalLiteral, intervalOf, makeInterval } from './interval.ts'

const delay = pgTable('delay', {
  id: integer().primaryKey(),
  days: integer().notNull(),
  minutes: integer(),
  seconds: real().notNull(),
  amount: numeric().notNull(),
})

describe('interval', () => {
  describe(intervalOf, () => {
    it('should render the duration as an interval parameter', () => {
      expect(
        render(intervalOf(Temporal.Duration.from({ days: 7, hours: 2 })))
      ).toStrictEqual({
        parameters: ['7 days 7200000000 microseconds'],
        text: '$1::interval',
      })
    })

    it('should be compared to an interval expression', () => {
      const expression = gt(
        subtract(now(), recipe.createdAt),
        intervalOf(Temporal.Duration.from({ days: 7 }))
      )

      expect(render(expression)).toStrictEqual({
        parameters: ['7 days'],
        text: '(now() - "recipe"."created_at") > $1::interval',
      })
    })

    it('should decode the value to a duration, and be an interval operand', async () => {
      expect.assertions(1)

      const week = intervalOf(Temporal.Duration.from({ days: 7 }))
      const rows = await databaseReturning([
        ['2024-01-08 10:00:00+00', '7 days'],
      ])
        .select({ nextWeek: add(event.startsAt, week), week })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ nextWeek: Temporal.Instant; week: Temporal.Duration; }>>()

      expect(rows).toStrictEqual([
        {
          nextWeek: Temporal.Instant.from('2024-01-08T10:00:00Z'),
          week: Temporal.Duration.from({ days: 7 }),
        },
      ])
    })
  })

  describe(makeInterval, () => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'values',
          expression: makeInterval({ days: 1, hours: 2 }),
          parameters: [1, 2],
          text: 'make_interval(days => $1, hours => $2)',
        },
        {
          name: 'expressions',
          expression: makeInterval({ days: delay.days, secs: delay.seconds }),
          parameters: [],
          text: 'make_interval(days => "delay"."days", secs => "delay"."seconds")',
        },
        {
          name: 'no field',
          expression: makeInterval({}),
          parameters: [],
          text: 'make_interval()',
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })
    })

    describe('result', () => {
      it('should decode the value to a duration, NULL when a field is', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([
          ['1 day 02:00:00', null, '2024-01-02 10:00:00+00'],
        ])
          .select({
            fixed: makeInterval({ days: delay.days, hours: 2 }),
            nullable: makeInterval({ mins: delay.minutes }),
            shifted: add(event.startsAt, makeInterval({ days: delay.days })),
          })
          .from(delay)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
          fixed: Temporal.Duration;
          nullable: Temporal.Duration | null;
          shifted: Temporal.Instant;
        }>>()

        expect(rows).toStrictEqual([
          {
            fixed: Temporal.Duration.from({ days: 1, hours: 2 }),
            nullable: null,
            shifted: Temporal.Instant.from('2024-01-02T10:00:00Z'),
          },
        ])
      })
    })

    describe('typing', () => {
      it('should only accept integers, any number for secs', () => {
        const validExpressions = [
          makeInterval({ months: 2, weeks: 3, years: 1 }),
          makeInterval({ secs: 1.5 }),
          makeInterval({ secs: delay.amount }),
          makeInterval({ days: sql<number>`2` }),
          makeInterval({ secs: event.quantity }),
        ]
        // Never called: `yarn type-check` fails if one of them compiles.
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2353 because `seconds` isn't a field: secs is
            return makeInterval({ seconds: 1 })
          },
          () => {
          // @ts-expect-error: TS2322 because days are an integer
            return makeInterval({ days: delay.seconds })
          },
          () => {
          // @ts-expect-error: TS2322 because text isn't a number
            return makeInterval({ days: recipe.title })
          },
          () => {
          // @ts-expect-error: TS2322 because a string isn't a number
            return makeInterval({ days: '1' })
          },
          () => {
          // @ts-expect-error: TS2322 because DISTINCT is only for aggregates
            return makeInterval({ days: distinct(delay.days) })
          },
          () => {
          // @ts-expect-error: TS2322 because days are an integer, not a numeric
            return makeInterval({ days: event.quantity })
          },
        ]

        expect(validExpressions).toHaveLength(5)
        expect(invalidCalls).toHaveLength(6)
      })
    })
  })

  describe(intervalLiteral, () => {
    it('should write the duration in the SQL, without parameter', () => {
      expect(
        render(intervalLiteral(Temporal.Duration.from({ days: -7, hours: -2 })))
      ).toStrictEqual({
        parameters: [],
        text: "interval '-7 days -7200000000 microseconds'",
      })
    })

    it('should be a parameterless operand, as a column default needs', () => {
      expect(
        render(add(now(), intervalLiteral(Temporal.Duration.from({ days: 7 }))))
      ).toStrictEqual({ parameters: [], text: "(now() + interval '7 days')" })
    })

    it('should decode the value to a duration', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['00:00:00']])
        .select({ zero: intervalLiteral(new Temporal.Duration()) })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ zero: Temporal.Duration; }>>()

      expect(rows).toStrictEqual([{ zero: new Temporal.Duration() }])
    })
  })
})
