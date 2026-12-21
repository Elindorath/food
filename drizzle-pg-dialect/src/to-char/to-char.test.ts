import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { avg } from '../avg/avg.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { toChar } from './to-char.ts'

describe(toChar, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a value and a format',
        expression: toChar(recipe.createdAt, 'YYYY-MM-DD'),
        parameters: ['YYYY-MM-DD'],
        text: 'to_char("recipe"."created_at", $1)',
      },
      {
        name: 'a format expression',
        expression: toChar(recipe.price, recipe.title),
        parameters: [],
        text: 'to_char("recipe"."price", "recipe"."title")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type the text from the arguments', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['4.5', '2024-01-01', null, '01:30', '1.50', '2024'],
      ])
        .select({
          average: toChar(avg(recipe.authorId), 'FM990D0'),
          createdAt: toChar(recipe.createdAt, 'YYYY-MM-DD'),
          day: toChar(event.day, 'YYYY'),
          length: toChar(event.length, 'HH24:MI'),
          price: toChar(recipe.price, 'FM990D00'),
          startsAt: toChar(event.startsAt, 'YYYY'),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        average: string | null;
        createdAt: string;
        day: string | null;
        length: string | null;
        price: string | null;
        startsAt: string;
      }>>()

      expect(rows).toStrictEqual([
        {
          average: '4.5',
          createdAt: '2024-01-01',
          day: null,
          length: '01:30',
          price: '1.50',
          startsAt: '2024',
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept numbers, dates and times, and a text format', () => {
      const validExpressions = [
        toChar(recipe.authorId, '999'),
        toChar(recipe.price, '999D99'),
        toChar(recipe.createdAt, 'YYYY'),
        toChar(event.startsAt, 'YYYY'),
        toChar(event.day, 'YYYY'),
        toChar(event.length, 'HH24'),
        toChar(sql<number>`1`, '9'),
        toChar(sql`now()`, 'YYYY'),
        toChar(recipe.createdAt, sql`'YYYY'`),
        toChar(event.quantity, 'FM999D99'),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text has no to_char()
          return toChar(recipe.title, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because custom columns of strings have no to_char()
          return toChar(event.timeZone, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have no to_char()
          return toChar(sql<boolean>`true`, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL can't infer the type of a parameter
          return toChar(3, '9')
        },
        () => {
          // @ts-expect-error: TS2345 because the format is text
          return toChar(recipe.createdAt, recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return toChar(distinct(recipe.createdAt), 'YYYY')
        },
      ]

      expect(validExpressions).toHaveLength(10)
      expect(invalidCalls).toHaveLength(6)
    })

    it('should only accept literal formats whose letters are patterns for the value', () => {
      const format = ['YYYY', 'MM'].join('-')
      const validExpressions = [
        toChar(recipe.createdAt, 'YYYY-MM-DD HH24:MI:SS'),
        toChar(recipe.createdAt, 'yyyy-mm-dd'),
        toChar(event.day, 'FMDay DD "de" TMMonth YYYY'),
        toChar(event.day, 'DDth'),
        toChar(event.startsAt, 'Y,YYY A.D. TZ'),
        toChar(event.length, 'HH24"h"MI'),
        toChar(recipe.price, 'FM999G990D00'),
        toChar(recipe.authorId, 'S9.99EEEE'),
        toChar(recipe.authorId, '999th'),
        toChar(sql`now()`, 'YYYY'),
        toChar(sql`1`, 'FM990D00'),
        toChar(recipe.createdAt, sql`${format}`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because `day` of `Today` is a pattern: text goes between double quotes
          return toChar(recipe.createdAt, 'Today is Day')
        },
        () => {
          // @ts-expect-error: TS2345 because `mn` isn't a pattern
          return toChar(recipe.createdAt, 'HH24:mn')
        },
        () => {
          // @ts-expect-error: TS2345 because date patterns don't format numbers
          return toChar(recipe.price, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because date patterns don't format numbers
          return toChar(avg(recipe.authorId), 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because the double quote isn't closed
          return toChar(event.day, 'DD "de')
        },
        () => {
          // @ts-expect-error: TS2345 because a format built at runtime can't be checked
          return toChar(recipe.createdAt, format)
        },
      ]

      expect(validExpressions).toHaveLength(12)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
