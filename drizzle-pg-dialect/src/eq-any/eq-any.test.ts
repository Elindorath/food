import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { eqAny, ltAll, neAll } from './eq-any.ts'

const queryBuilder = new QueryBuilder()

describe(eqAny, () => {
  describe(eqAny, () => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'values',
          expression: eqAny(recipe.authorId, [1, 2]),
          parameters: [[1, 2]],
          text: '"recipe"."author_id" = any($1)',
        },
        {
          name: 'no value',
          expression: eqAny(recipe.authorId, []),
          parameters: [[]],
          text: '"recipe"."author_id" = any($1)',
        },
        {
          name: 'an array expression',
          expression: eqAny(recipe.title, recipe.tags),
          parameters: [],
          text: '"recipe"."title" = any("recipe"."tags")',
        },
        {
          name: 'values of an SQL expression',
          expression: eqAny(sql<string>`lower(${recipe.title})`, ['soup']),
          parameters: [['soup']],
          text: 'lower("recipe"."title") = any($1)',
        },
        {
          name: 'a subquery',
          expression: eqAny(recipe.id, queryBuilder.select({ id: event.id }).from(event)),
          parameters: [],
          text: '"recipe"."id" = any(select "id" from "event")',
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })

      it('should encode values as the column of the expression encodes them', () => {
        const expression = eqAny(event.day, [
          Temporal.PlainDate.from('2024-01-02'),
          Temporal.PlainDate.from('2024-01-03'),
        ])

        expect(render(expression).parameters).toStrictEqual([
          ['2024-01-02', '2024-01-03'],
        ])
      })
    })

    describe('result', () => {
      it('should type the comparison from the arguments', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([[null, false, true]])
          .select({
            authorId: eqAny(recipe.authorId, [1]),
            tags: eqAny(recipe.title, recipe.tags),
            title: eqAny(recipe.title, ['Soup']),
          })
          .from(recipe)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
          authorId: boolean | null;
          tags: boolean | null;
          title: boolean;
        }>>()

        expect(rows).toStrictEqual([
          { authorId: null, tags: false, title: true },
        ])
      })
    })

    describe('typing', () => {
      it('should only accept values of the type of the expression', () => {
        const validExpressions = [
          eqAny(recipe.authorId, [1, 2]),
          eqAny(recipe.mood, ['happy']),
          eqAny(recipe.title, recipe.tags),
          eqAny(recipe.title, sql<string[]>`array['Soup']`),
          eqAny(recipe.title, sql`array['Soup']`),
          eqAny(sql`lower(${recipe.title})`, ['soup']),
          eqAny(recipe.id, queryBuilder.select({ id: event.id }).from(event)),
          eqAny(recipe.authorId, queryBuilder.select({ id: event.id }).from(event)),
          eqAny(recipe.title, queryBuilder.select({ subtitle: recipe.subtitle }).from(recipe)),
        ]
        // Never called: `yarn type-check` fails if one of them compiles.
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2769 because a string isn't a number
            return eqAny(recipe.authorId, ['1'])
          },
          () => {
          // @ts-expect-error: TS2769 because the value isn't one of the enum
            return eqAny(recipe.mood, ['angry'])
          },
          () => {
          // @ts-expect-error: TS2769 because NULL never equals the expression
            return eqAny(recipe.authorId, [null])
          },
          () => {
          // @ts-expect-error: TS2769 because values are an array
            return eqAny(recipe.authorId, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because text isn't a number
            return eqAny(recipe.authorId, recipe.tags)
          },
          () => {
          // @ts-expect-error: TS2769 because a number isn't an array
            return eqAny(recipe.authorId, sql<number>`1`)
          },
          () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
            return eqAny(distinct(recipe.authorId), [1])
          },
          () => {
          // @ts-expect-error: TS2769 because the query selects text, not numbers
            return eqAny(recipe.id, queryBuilder.select({ title: recipe.title }).from(recipe))
          },
        ]

        expect(validExpressions).toHaveLength(9)
        expect(invalidCalls).toHaveLength(8)
      })
    })
  })

  describe(neAll, () => {
    it.for([
      {
        name: 'values',
        expression: neAll(recipe.authorId, [1, 2]),
        parameters: [[1, 2]],
        text: '"recipe"."author_id" <> all($1)',
      },
      {
        name: 'an array expression',
        expression: neAll(recipe.title, recipe.tags),
        parameters: [],
        text: '"recipe"."title" <> all("recipe"."tags")',
      },
      {
        name: 'a subquery',
        expression: neAll(recipe.id, queryBuilder.select({ id: event.id }).from(event)),
        parameters: [],
        text: '"recipe"."id" <> all(select "id" from "event")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should encode values as the column of the expression encodes them', () => {
      expect(render(neAll(event.day, [Temporal.PlainDate.from('2024-01-02')])).parameters).toStrictEqual([['2024-01-02']])
    })

    it('should type the comparison as eqAny', () => {
      expectTypeOf<[
      typeof neAll<typeof recipe.title>,
      typeof neAll<typeof recipe.authorId>
      ]>().toEqualTypeOf<[
      typeof eqAny<typeof recipe.title>,
      typeof eqAny<typeof recipe.authorId>
      ]>()

      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2769 because a string isn't a number
          return neAll(recipe.authorId, ['1'])
        },
        () => {
        // @ts-expect-error: TS2769 because the query selects text, not numbers
          return neAll(recipe.id, queryBuilder.select({ title: recipe.title }).from(recipe))
        },
      ]

      expect(invalidCalls).toHaveLength(2)
    })
  })

  describe(ltAll, () => {
    it('should render a value, sent as a parameter, less than every element', () => {
      expect(render(ltAll('a', recipe.tags))).toStrictEqual({ parameters: ['a'], text: '$1 < all("recipe"."tags")' })
    })

    it('should only accept a value of the type of the elements', () => {
    // @ts-expect-error: TS2345 because a number compared with text
      expect(render(ltAll(1, recipe.tags)).parameters).toStrictEqual([1])
    })
  })
})
