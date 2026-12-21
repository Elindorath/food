import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { Decimal } from '../columns/decimal-columns.ts'
import { currentDate } from '../current-date/current-date.ts'
import { distinct } from '../distinct/distinct.ts'
import { now } from '../now/now.ts'
import { databaseReturning, oneHour, recipe, render, schedule } from '../test-utilities.ts'

import { add, divide, modulo, multiply, negate, subtract } from './arithmetic.ts'

describe('date and time arithmetic', () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a timestamp and an interval',
        expression: add(schedule.startsAt, schedule.length),
        parameters: [],
        text: '("schedule"."starts_at" + "schedule"."length")',
      },
      {
        name: 'a duration, cast to an interval',
        expression: add(schedule.startsAt, oneHour),
        parameters: ['3600000000 microseconds'],
        text: '("schedule"."starts_at" + $1::interval)',
      },
      {
        name: 'a number of days, cast to an integer',
        expression: subtract(schedule.day, 3),
        parameters: [3],
        text: '("schedule"."day" - $1::integer)',
      },
      {
        name: 'an instant, cast to a timestamp with time zone',
        expression: subtract(
          schedule.startsAt,
          Temporal.Instant.from('2024-01-01T00:00:00Z')
        ),
        parameters: ['2024-01-01T00:00:00Z'],
        text: '("schedule"."starts_at" - $1::timestamptz)',
      },
      {
        name: 'an expression of a registered type',
        expression: subtract(now(), schedule.createdAt),
        parameters: [],
        text: '(now() - "schedule"."created_at")',
      },
      {
        name: 'a factor, cast to a double precision',
        expression: multiply(2, schedule.length),
        parameters: [2],
        text: '($1::double precision * "schedule"."length")',
      },
      {
        name: 'a decimal factor',
        expression: multiply(schedule.length, schedule.rate),
        parameters: [],
        text: '("schedule"."length" * "schedule"."rate")',
      },
      {
        name: 'a BigNumber factor, cast to a numeric',
        expression: multiply(schedule.length, new Decimal('1.5')),
        parameters: ['1.5'],
        text: '("schedule"."length" * $1::numeric)',
      },
      {
        name: 'a divisor column',
        expression: divide(schedule.length, schedule.dayCount),
        parameters: [],
        text: '("schedule"."length" / "schedule"."day_count")',
      },
      {
        name: 'nested operations',
        expression: add(
          subtract(schedule.endsAt, schedule.startsAt),
          schedule.length
        ),
        parameters: [],
        text: '(("schedule"."ends_at" - "schedule"."starts_at") + "schedule"."length")',
      },
      {
        name: 'a negated interval',
        expression: negate(schedule.length),
        parameters: [],
        text: '(-"schedule"."length")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode and type the result as PostgreSQL resolves its type', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          '2 days 03:00:00',
          '11:30:00',
          '2024-01-02 01:30:00',
          4,
          '03:00:00',
          '03:00:00',
          '01:30:00',
          '2024-01-05',
          '-01:30:00',
          '02:15:00',
          '2024-01-01 11:00:00',
          '2024-01-01 01:30:00+00',
          '2024-01-01 11:00:00+00',
        ],
      ])
        .select({
          age: subtract(now(), schedule.createdAt),
          closesAt: add(schedule.opensAt, schedule.length),
          dayAndLength: add(schedule.day, schedule.length),
          days: subtract(currentDate(), schedule.day),
          doubled: multiply(schedule.length, 2),
          doubledPause: multiply(schedule.pause, 2),
          elapsed: subtract(schedule.endsAt, schedule.startsAt),
          laterDay: add(schedule.day, 3),
          negated: negate(schedule.length),
          scaled: multiply(schedule.length, schedule.rate),
          shiftedCreation: add(schedule.createdAt, oneHour),
          shiftedInstant: add(
            Temporal.Instant.from('2024-01-01T00:00:00Z'),
            schedule.length
          ),
          shiftedStart: add(schedule.startsAt, schedule.length),
        })
        .from(schedule)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        age: Temporal.Duration;
        closesAt: Temporal.PlainTime | null;
        dayAndLength: Temporal.PlainDateTime;
        days: number;
        doubled: Temporal.Duration;
        doubledPause: string | null;
        elapsed: Temporal.Duration | null;
        laterDay: Temporal.PlainDate;
        negated: Temporal.Duration;
        scaled: Temporal.Duration;
        shiftedCreation: Date;
        shiftedInstant: Temporal.Instant;
        shiftedStart: Temporal.Instant;
      }>>()

      expect(rows).toStrictEqual([
        {
          age: Temporal.Duration.from('P2DT3H'),
          closesAt: Temporal.PlainTime.from('11:30:00'),
          dayAndLength: Temporal.PlainDateTime.from('2024-01-02T01:30:00'),
          days: 4,
          doubled: Temporal.Duration.from('PT3H'),
          doubledPause: '03:00:00',
          elapsed: Temporal.Duration.from('PT1H30M'),
          laterDay: Temporal.PlainDate.from('2024-01-05'),
          negated: Temporal.Duration.from('-PT1H30M'),
          scaled: Temporal.Duration.from('PT2H15M'),
          shiftedCreation: new Date('2024-01-01T11:00:00Z'),
          shiftedInstant: Temporal.Instant.from('2024-01-01T01:30:00Z'),
          shiftedStart: Temporal.Instant.from('2024-01-01T11:00:00Z'),
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept the operations PostgreSQL defines on dates and times', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because PostgreSQL adds no two timestamps
          return add(schedule.startsAt, schedule.endsAt)
        },
        () => {
          // @ts-expect-error: TS2769 because a timestamp and a date are different types
          return subtract(schedule.startsAt, schedule.day)
        },
        () => {
          // @ts-expect-error: TS2769 because a number of days is added to a date, not to a timestamp
          return add(schedule.startsAt, 1)
        },
        () => {
          // @ts-expect-error: TS2769 because a timestamp isn't multiplied
          return multiply(schedule.startsAt, 2)
        },
        () => {
          // @ts-expect-error: TS2769 because a number isn't divided by an interval
          return divide(2, schedule.length)
        },
        () => {
          // @ts-expect-error: TS2769 because PostgreSQL has no % for intervals
          return modulo(schedule.length, 2)
        },
        () => {
          // @ts-expect-error: TS2769 because the type of an untyped expression isn't known at runtime
          return subtract(sql<Temporal.Instant>`now()`, schedule.startsAt)
        },
        () => {
          // @ts-expect-error: TS2769 because two values are computed in JavaScript
          return add(Temporal.Instant.from('2024-01-01T00:00:00Z'), oneHour)
        },
        () => {
          // @ts-expect-error: TS2769 because text isn't a date
          return add(recipe.title, oneHour)
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return add(distinct(schedule.startsAt), oneHour)
        },
        () => {
          // @ts-expect-error: TS2769 because a timestamp isn't negated
          return negate(schedule.startsAt)
        },
      ]

      expect(invalidCalls).toHaveLength(11)
    })
  })
})
