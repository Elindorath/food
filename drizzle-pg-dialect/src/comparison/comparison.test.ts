import { describe, expect, expectTypeOf, it } from 'vitest'

import { currentDate } from '../current-date/current-date.ts'
import { distinct } from '../distinct/distinct.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { between, eq, gt, gte, isDistinctFrom, lt, lte, ne, notBetween } from './comparison.ts'

describe('comparison', () => {
  describe.each([
    { compare: eq, operator: '=' },
    { compare: ne, operator: '<>' },
    { compare: lt, operator: '<' },
    { compare: lte, operator: '<=' },
    { compare: gt, operator: '>' },
    { compare: gte, operator: '>=' },
  ])('$operator', ({ compare, operator }) => {
    it('should compare an expression with a value, sent as a parameter', () => {
      expect(render(compare(recipe.id, 3))).toStrictEqual({ parameters: [3], text: `"recipe"."id" ${operator} $1` })
    })

    it('should compare two expressions', () => {
      expect(render(compare(recipe.authorId, recipe.id))).toStrictEqual({
        parameters: [],
        text: `"recipe"."author_id" ${operator} "recipe"."id"`,
      })
    })
  })

  describe(eq, () => {
    it('should encode a value as the column of the expression encodes it', () => {
      expect(render(eq(event.startsAt, Temporal.Instant.from('2026-01-01T10:00:00.123456789Z'))).parameters).toStrictEqual([
        '2026-01-01T10:00:00.123456Z',
      ])
    })

    it('should be NULL when an operand can be NULL', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[true, null]])
        .select({ notNull: eq(recipe.id, 3), nullable: eq(recipe.id, recipe.authorId) })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ notNull: boolean; nullable: boolean | null; }>>()

      expect(rows).toStrictEqual([{ notNull: true, nullable: null }])
    })

    it('should only accept operands of the same type, outside distinct()', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because PostgreSQL would cast the date to midnight in the session time zone
          return eq(event.startsAt, currentDate())
        },
        () => {
        // @ts-expect-error: TS2345 because A number isn't text
          return eq(lower(recipe.title), 3)
        },
        () => {
        // @ts-expect-error: TS2345 because `= NULL` is never true: use `isNull()`
          return eq(recipe.authorId, null)
        },
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return eq(distinct(recipe.id), 1)
        },
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return eq(recipe.id, distinct(recipe.authorId))
        },
      ]

      expect(invalidCalls).toHaveLength(5)
    })
  })

  describe.each([
    { compare: between, operator: 'between' },
    { compare: notBetween, operator: 'not between' },
  ])('$operator', ({ compare, operator }) => {
    it('should compare an expression with values, sent as parameters', () => {
      expect(render(compare(recipe.id, 1, 3))).toStrictEqual({ parameters: [1, 3], text: `"recipe"."id" ${operator} $1 and $2` })
    })

    it('should compare an expression with expressions', () => {
      expect(render(compare(recipe.id, recipe.authorId, 3))).toStrictEqual({
        parameters: [3],
        text: `"recipe"."id" ${operator} "recipe"."author_id" and $1`,
      })
    })

    it('should encode values as the column of the expression encodes them', () => {
      const range = compare(event.day, Temporal.PlainDate.from('2026-01-01'), Temporal.PlainDate.from('2026-01-31'))

      expect(render(range).parameters).toStrictEqual(['2026-01-01', '2026-01-31'])
    })

    it('should be NULL when an operand can be NULL', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[true, null]])
        .select({ notNull: compare(recipe.id, 1, 3), nullable: compare(recipe.id, recipe.authorId, 3) })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ notNull: boolean; nullable: boolean | null; }>>()

      expect(rows).toStrictEqual([{ notNull: true, nullable: null }])
    })

    it('should only accept bounds of the type of the expression, outside distinct()', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because A string isn't a number
          return compare(recipe.id, '1', 3)
        },
        () => {
        // @ts-expect-error: TS2345 because Text isn't a number
          return compare(recipe.id, 1, recipe.title)
        },
        () => {
        // @ts-expect-error: TS2345 because NULL isn't a bound: use `lte()` for a range open below
          return compare(recipe.id, null, 3)
        },
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return compare(distinct(recipe.id), 1, 3)
        },
      ]

      expect(invalidCalls).toHaveLength(4)
    })
  })

  describe(isDistinctFrom, () => {
    it('should render the comparison, NULL counting as a value', () => {
      expect(render(isDistinctFrom(recipe.subtitle, recipe.title))).toStrictEqual({
        parameters: [],
        text: '"recipe"."subtitle" is distinct from "recipe"."title"',
      })
    })

    it('should only accept an operand of the type of the other', () => {
    // @ts-expect-error: TS2345 because text compared with a number
      expect(render(isDistinctFrom(recipe.title, recipe.authorId)).parameters).toStrictEqual([])
    })
  })
})
