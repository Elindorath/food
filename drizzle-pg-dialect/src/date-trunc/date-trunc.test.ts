import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { subtract } from '../arithmetic/arithmetic.ts'
import { currentDate } from '../current-date/current-date.ts'
import { distinct } from '../distinct/distinct.ts'
import { now } from '../now/now.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { dateTrunc } from './date-trunc.ts'

describe(dateTrunc, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a timestamp',
        expression: dateTrunc('month', recipe.createdAt),
        parameters: ['month'],
        text: 'date_trunc($1, "recipe"."created_at")',
      },
      {
        name: 'a timestamp with time zone in a time zone',
        expression: dateTrunc('day', event.startsAt, 'Europe/Paris'),
        parameters: ['day', 'Europe/Paris'],
        text: 'date_trunc($1, "event"."starts_at", $2)',
      },
      {
        name: 'a date, through a timestamp',
        expression: dateTrunc('month', event.day),
        parameters: ['month'],
        text: 'date_trunc($1, "event"."day"::timestamp)::date',
      },
      {
        name: 'a registered date expression',
        expression: dateTrunc('year', currentDate()),
        parameters: ['year'],
        text: 'date_trunc($1, current_date::timestamp)::date',
      },
      {
        name: 'an interval',
        expression: dateTrunc('hour', event.length),
        parameters: ['hour'],
        text: 'date_trunc($1, "event"."length")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode and type the value as the source', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          '2024-01-01 00:00:00',
          '2024-01-01',
          '01:00:00',
          '2024-01-01 23:00:00+00',
          '2024-01-01 00:00:00+00',
        ],
      ])
        .select({
          createdAt: dateTrunc('month', recipe.createdAt),
          day: dateTrunc('month', event.day),
          length: dateTrunc('hour', event.length),
          startsAt: dateTrunc('day', event.startsAt, 'Europe/Paris'),
          today: dateTrunc('day', now()),
        })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        createdAt: Date;
        day: Temporal.PlainDate | null;
        length: Temporal.Duration | null;
        startsAt: Temporal.Instant;
        today: Temporal.Instant;
      }>>()

      expect(rows).toStrictEqual([
        {
          createdAt: new Date('2024-01-01T00:00:00Z'),
          day: Temporal.PlainDate.from('2024-01-01'),
          length: Temporal.Duration.from('PT1H'),
          startsAt: Temporal.Instant.from('2024-01-01T23:00:00Z'),
          today: Temporal.Instant.from('2024-01-01T00:00:00Z'),
        },
      ])
    })

    it('should register the type of the source, for date and time arithmetic', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['05:30:00']])
        .select({ sinceMidnight: subtract(now(), dateTrunc('day', now())) })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ sinceMidnight: Temporal.Duration; }>>()

      expect(rows).toStrictEqual([
        { sinceMidnight: Temporal.Duration.from('PT5H30M') },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept dates, times and intervals, and a time zone for instants', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because `days` isn't a field
          return dateTrunc('days', recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because numbers aren't truncated by date_trunc
          return dateTrunc('day', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because the type of an untyped expression isn't known at runtime
          return dateTrunc('day', sql<Temporal.Instant>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because a time zone only applies to a timestamp with time zone
          return dateTrunc('day', event.day, 'Europe/Paris')
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return dateTrunc('day', distinct(recipe.createdAt))
        },
      ]

      expect(invalidCalls).toHaveLength(5)
    })
  })
})
