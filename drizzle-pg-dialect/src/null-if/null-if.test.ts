import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { nullIf } from './null-if.ts'

describe(nullIf, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a value',
        expression: nullIf(recipe.title, ''),
        parameters: [''],
        text: 'nullif("recipe"."title", $1)',
      },
      {
        name: 'an expression',
        expression: nullIf(recipe.createdAt, recipe.deletedAt),
        parameters: [],
        text: 'nullif("recipe"."created_at", "recipe"."deleted_at")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should encode the value as the column of the expression encodes it', () => {
      const expression = nullIf(event.day, Temporal.PlainDate.from('2024-01-02'))

      expect(render(expression).parameters).toStrictEqual(['2024-01-02'])
    })
  })

  describe('result', () => {
    it('should decode values as the expression and type them as nullable', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [null, '2024-01-01 10:00:00', '2024-01-02', 'Soup'],
      ])
        .select({
          authorId: nullIf(recipe.authorId, 0),
          createdAt: nullIf(recipe.createdAt, recipe.deletedAt),
          day: nullIf(event.day, Temporal.PlainDate.from('1970-01-01')),
          title: nullIf(recipe.title, ''),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorId: number | null;
        createdAt: Date | null;
        day: Temporal.PlainDate | null;
        title: string | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: null,
          createdAt: new Date('2024-01-01T10:00:00Z'),
          day: Temporal.PlainDate.from('2024-01-02'),
          title: 'Soup',
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept a value of the type of the expression', () => {
      const validExpressions = [
        nullIf(recipe.title, ''),
        nullIf(recipe.mood, 'sad'),
        nullIf(recipe.tags, []),
        nullIf(recipe.authorId, sql`0`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because a number isn't text
          return nullIf(recipe.title, 0)
        },
        () => {
          // @ts-expect-error: TS2345 because the value isn't one of the enum
          return nullIf(recipe.mood, 'angry')
        },
        () => {
          // @ts-expect-error: TS2345 because a timestamp isn't a number
          return nullIf(recipe.authorId, recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because NULL never equals the expression
          return nullIf(recipe.authorId, null)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return nullIf(distinct(recipe.authorId), 0)
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
