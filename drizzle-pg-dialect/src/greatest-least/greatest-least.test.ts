import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { greatest, least } from './greatest-least.ts'

describe.each([
  { name: 'greatest', extremum: greatest },
  { name: 'least', extremum: least },
])('$name', ({ name, extremum }) => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'expressions',
        expression: extremum(recipe.createdAt, recipe.deletedAt),
        parameters: [],
        text: `${name}("recipe"."created_at", "recipe"."deleted_at")`,
      },
      {
        name: 'values',
        expression: extremum(recipe.authorId, 1, 2),
        parameters: [1, 2],
        text: `${name}("recipe"."author_id", $1, $2)`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should encode values as the column of the expression encodes them', () => {
      const expression = extremum(
        event.day,
        Temporal.PlainDate.from('2024-01-02')
      )

      expect(render(expression).parameters).toStrictEqual(['2024-01-02'])
    })
  })

  describe('result', () => {
    it('should decode values as the expression and type them from the arguments', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [3, '2024-01-03', '2024-01-02 10:00:00', null, null],
      ])
        .select({
          authorId: extremum(recipe.authorId, 1),
          day: extremum(event.day, Temporal.PlainDate.from('2024-01-02')),
          lastChange: extremum(recipe.createdAt, recipe.deletedAt),
          nullable: extremum(recipe.authorId, sql<number | null>`null`),
          untyped: extremum(sql`null`, recipe.authorId),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorId: number;
        day: Temporal.PlainDate;
        lastChange: Date;
        nullable: number | null;
        untyped: unknown;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: 3,
          day: Temporal.PlainDate.from('2024-01-03'),
          lastChange: new Date('2024-01-02T10:00:00Z'),
          nullable: null,
          untyped: null,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept values of the type of the expression', () => {
      const validExpressions = [
        extremum(recipe.createdAt, recipe.deletedAt),
        extremum(recipe.authorId, 1),
        extremum(recipe.mood, 'happy'),
        extremum(recipe.authorId, sql`1`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2555 because a second argument is needed
          return extremum(recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because a string isn't a number
          return extremum(recipe.authorId, '1')
        },
        () => {
          // @ts-expect-error: TS2345 because the value isn't one of the enum
          return extremum(recipe.mood, 'angry')
        },
        () => {
          // @ts-expect-error: TS2345 because a timestamp isn't a number
          return extremum(recipe.authorId, recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because a NULL value is skipped
          return extremum(recipe.authorId, null)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return extremum(distinct(recipe.authorId), 1)
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
