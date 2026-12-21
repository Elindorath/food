import { describe, expect, expectTypeOf, it } from 'vitest'

import { isNull } from '../is-null/is-null.ts'
import { lower, upper } from '../lower-upper/lower-upper.ts'
import { max, min } from '../min-max/min-max.ts'
import { databaseReturning, oneHour, render, schedule } from '../test-utilities.ts'

import { add, subtract } from './arithmetic.ts'

describe('date and time arithmetic', () => {
  describe('min and max', () => {
    it('should render aggregates and windows as operands', () => {
      expect(
        render(subtract(max(schedule.endsAt), min(schedule.startsAt))).text
      ).toBe('(max("schedule"."ends_at") - min("schedule"."starts_at"))')
      expect(
        render(subtract(schedule.startsAt, min(schedule.startsAt).over()))
          .text
      ).toBe('("schedule"."starts_at" - min("schedule"."starts_at") over ())')
    })

    it('should decode and type the result from the type of the aggregated column', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['2024-01-03', '2024-01-01 11:00:00+00', '00:30:00', '01:30:00'],
      ])
        .select({
          dayAfterFirst: add(min(schedule.day), 1),
          lastLiveEnd: add(
            max(schedule.startsAt).filter(isNull(schedule.endsAt)),
            oneHour
          ),
          sinceFirst: subtract(
            schedule.startsAt,
            min(schedule.startsAt).over()
          ),
          span: subtract(max(schedule.endsAt), min(schedule.startsAt)),
        })
        .from(schedule)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        dayAfterFirst: Temporal.PlainDate | null;
        lastLiveEnd: Temporal.Instant | null;
        sinceFirst: Temporal.Duration | null;
        span: Temporal.Duration | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          dayAfterFirst: Temporal.PlainDate.from('2024-01-03'),
          lastLiveEnd: Temporal.Instant.from('2024-01-01T11:00:00Z'),
          sinceFirst: Temporal.Duration.from('PT30M'),
          span: Temporal.Duration.from('PT1H30M'),
        },
      ])
    })
  })

  describe('range bounds', () => {
    it('should render bounds as operands', () => {
      expect(
        render(subtract(upper(schedule.period), lower(schedule.period))).text
      ).toBe('(upper("schedule"."period") - lower("schedule"."period"))')
    })

    it('should decode and type the result from the type of the bounds', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[7, '01:30:00', '2024-01-08']])
        .select({
          days: subtract(upper(schedule.period), lower(schedule.period)),
          slotLength: subtract(upper(schedule.slot), lower(schedule.slot)),
          weekAfterStart: add(lower(schedule.period), 7),
        })
        .from(schedule)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        days: number | null;
        slotLength: Temporal.Duration | null;
        weekAfterStart: Temporal.PlainDate | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          days: 7,
          slotLength: Temporal.Duration.from('PT1H30M'),
          weekAfterStart: Temporal.PlainDate.from('2024-01-08'),
        },
      ])
    })
  })
})
