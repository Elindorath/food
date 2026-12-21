import { sql } from 'drizzle-orm'
import { integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { instantRange } from '../columns/range-columns.ts'
import type { Range } from '../columns/range-columns.ts'
import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { lower, upper } from './lower-upper.ts'

const booking = pgTable('booking', {
  id: integer().primaryKey(),
  stay: instantRange().notNull(),
})

describe.each([
  { name: 'lower', caseOrBound: lower },
  { name: 'upper', caseOrBound: upper },
])('$name', ({ name, caseOrBound }) => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a column',
        expression: caseOrBound(recipe.title),
        parameters: [],
        text: `${name}("recipe"."title")`,
      },
      {
        name: 'a string',
        expression: caseOrBound('Soup'),
        parameters: ['Soup'],
        text: `${name}($1)`,
      },
      {
        name: 'a comparison of both sides',
        expression: eq(caseOrBound(recipe.title), caseOrBound('Soup')),
        parameters: ['Soup'],
        text: `${name}("recipe"."title") = ${name}($1)`,
      },
      {
        name: 'a range',
        expression: caseOrBound(event.period),
        parameters: [],
        text: `${name}("event"."period")`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type the text from the argument', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['soup', null, 'europe/paris', 'soup'],
      ])
        .select({
          string: caseOrBound('Soup'),
          subtitle: caseOrBound(recipe.subtitle),
          timeZone: caseOrBound(event.timeZone),
          title: caseOrBound(recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        string: string;
        subtitle: string | null;
        timeZone: string | null;
        title: string;
      }>>()

      expect(rows).toStrictEqual([
        {
          string: 'soup',
          subtitle: null,
          timeZone: 'europe/paris',
          title: 'soup',
        },
      ])
    })

    it('should decode and type the bound of a range as the range column decodes its bounds', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['2024-01-02', '2024-01-01 10:00:00+00', null],
      ])
        .select({
          day: caseOrBound(event.period),
          instant: caseOrBound(booking.stay),
          unbounded: caseOrBound(event.period),
        })
        .from(booking)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        day: Temporal.PlainDate | null;
        instant: Temporal.Instant | null;
        unbounded: Temporal.PlainDate | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          day: Temporal.PlainDate.from('2024-01-02'),
          instant: Temporal.Instant.from('2024-01-01T10:00:00Z'),
          unbounded: null,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept text and range columns', () => {
      const validExpressions = [
        caseOrBound(recipe.title),
        caseOrBound(event.timeZone),
        caseOrBound('Soup'),
        caseOrBound(sql<string>`${recipe.title} || 'S'`),
        caseOrBound(sql`${recipe.title} || 'S'`),
        caseOrBound(event.period),
        caseOrBound(booking.stay),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because integers aren't text
          return caseOrBound(recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2769 because PostgreSQL doesn't cast enums to text implicitly
          return caseOrBound(recipe.mood)
        },
        () => {
          // @ts-expect-error: TS2769 because ranges are decoded by their column
          return caseOrBound(sql<Range<Temporal.PlainDate>>`daterange('2024-01-01', null)`)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return caseOrBound(sql<number>`1`)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return caseOrBound(3)
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return caseOrBound(distinct(recipe.title))
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return caseOrBound(distinct(event.period))
        },
      ]

      expect(validExpressions).toHaveLength(7)
      expect(invalidCalls).toHaveLength(7)
    })
  })
})
