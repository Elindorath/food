import { sql } from 'drizzle-orm'
import { bigint, integer, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { toTimestamp } from './to-timestamp.ts'

const upload = pgTable('upload', {
  id: integer().primaryKey(),
  epoch: bigint({ mode: 'number' }).notNull(),
  label: text(),
})

describe(toTimestamp, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'seconds',
        expression: toTimestamp(1_700_000_000),
        parameters: [1_700_000_000],
        text: 'to_timestamp($1)',
      },
      {
        name: 'a seconds expression',
        expression: toTimestamp(upload.epoch),
        parameters: [],
        text: 'to_timestamp("upload"."epoch")',
      },
      {
        name: 'a string and a format',
        expression: toTimestamp('02/01/2024', 'DD/MM/YYYY'),
        parameters: ['02/01/2024', 'DD/MM/YYYY'],
        text: 'to_timestamp($1, $2)',
      },
      {
        name: 'a text expression and a format expression',
        expression: toTimestamp(upload.label, recipe.title),
        parameters: [],
        text: 'to_timestamp("upload"."label", "recipe"."title")',
      },
    ])('should render $name', ({ expression, parameters, text: query }) => {
      expect(render(expression)).toStrictEqual({ parameters, text: query })
    })
  })

  describe('result', () => {
    it('should decode and type the value as an instant', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['2023-11-14 22:13:20+00', null, '2024-01-02 00:00:00+00'],
      ])
        .select({
          fromEpoch: toTimestamp(upload.epoch),
          fromLabel: toTimestamp(upload.label, 'DD/MM/YYYY'),
          fromString: toTimestamp('02/01/2024', 'DD/MM/YYYY'),
        })
        .from(upload)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        fromEpoch: Temporal.Instant;
        fromLabel: Temporal.Instant | null;
        fromString: Temporal.Instant;
      }>>()

      expect(rows).toStrictEqual([
        {
          fromEpoch: Temporal.Instant.from('2023-11-14T22:13:20Z'),
          fromLabel: null,
          fromString: Temporal.Instant.from('2024-01-02T00:00:00Z'),
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept seconds, or text with a date and time format', () => {
      const format = ['DD', 'MM'].join('/')
      const validExpressions = [
        toTimestamp(1_700_000_000),
        toTimestamp(upload.epoch),
        toTimestamp(recipe.price),
        toTimestamp(sql<number>`extract(epoch from now())`),
        toTimestamp('2024-01-02', 'YYYY-MM-DD'),
        toTimestamp(upload.label, 'FXDD/MM/YYYY HH24:MI'),
        toTimestamp(upload.label, '"le" DD TMMonth YYYY'),
        toTimestamp(upload.label, sql`${format}`),
        toTimestamp(event.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because text needs a format
          return toTimestamp('2024-01-02')
        },
        () => {
          // @ts-expect-error: TS2769 because a timestamp isn't a number of seconds
          return toTimestamp(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because numbers are seconds, without a format
          return toTimestamp(upload.epoch, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because `le` isn't a pattern: text goes between double quotes
          return toTimestamp(upload.label, 'le DD/MM')
        },
        () => {
          // @ts-expect-error: TS2345 because numeric patterns don't read dates
          return toTimestamp(upload.label, '9G999')
        },
        () => {
          // @ts-expect-error: TS2345 because a format built at runtime can't be checked
          return toTimestamp(upload.label, format)
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return toTimestamp(distinct(upload.epoch))
        },
      ]

      expect(validExpressions).toHaveLength(9)
      expect(invalidCalls).toHaveLength(7)
    })
  })
})
