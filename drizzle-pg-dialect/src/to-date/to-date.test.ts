import { sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { toDate } from './to-date.ts'

const upload = pgTable('upload', {
  id: integer().primaryKey(),
  label: text(),
})

describe(toDate, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a string and a format',
        expression: toDate('02/01/2024', 'DD/MM/YYYY'),
        parameters: ['02/01/2024', 'DD/MM/YYYY'],
        text: 'to_date($1, $2)',
      },
      {
        name: 'a text expression and a format expression',
        expression: toDate(upload.label, recipe.title),
        parameters: [],
        text: 'to_date("upload"."label", "recipe"."title")',
      },
    ])('should render $name', ({ expression, parameters, text: query }) => {
      expect(render(expression)).toStrictEqual({ parameters, text: query })
    })
  })

  describe('result', () => {
    it('should decode and type the value as a plain date', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null, '2024-01-02']])
        .select({
          fromLabel: toDate(upload.label, 'DD/MM/YYYY'),
          fromString: toDate('02/01/2024', 'DD/MM/YYYY'),
        })
        .from(upload)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        fromLabel: Temporal.PlainDate | null;
        fromString: Temporal.PlainDate;
      }>>()

      expect(rows).toStrictEqual([
        { fromLabel: null, fromString: Temporal.PlainDate.from('2024-01-02') },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept text with a date and time format', () => {
      const format = ['DD', 'MM'].join('/')
      const validExpressions = [
        toDate('2024-01-02', 'YYYY-MM-DD'),
        toDate(upload.label, 'FXDD/MM/YYYY'),
        toDate(upload.label, '"le" DD TMMonth YYYY'),
        toDate(upload.label, sql`${format}`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2554 because text needs a format
          return toDate('2024-01-02')
        },
        () => {
          // @ts-expect-error: TS2345 because a number isn't text
          return toDate(recipe.authorId, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because `le` isn't a pattern: text goes between double quotes
          return toDate(upload.label, 'le DD/MM')
        },
        () => {
          // @ts-expect-error: TS2345 because numeric patterns don't read dates
          return toDate(upload.label, '9G999')
        },
        () => {
          // @ts-expect-error: TS2345 because a format built at runtime can't be checked
          return toDate(upload.label, format)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return toDate(distinct(upload.label), 'YYYY')
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
