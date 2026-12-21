import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { and, not, or } from './logical.ts'

import type { SQL } from 'drizzle-orm'

describe('logical', () => {
  describe.each([
    { name: 'and', operator: and },
    { name: 'or', operator: or },
  ])('$name', ({ name, operator }) => {
    it('should render the conditions between parentheses', () => {
      expect(render(operator(eq(recipe.id, 1), eq(recipe.title, 'a'), sql`true`))).toStrictEqual({
        parameters: [1, 'a'],
        text: `("recipe"."id" = $1 ${name} "recipe"."title" = $2 ${name} true)`,
      })
    })

    it('should leave out undefined conditions', () => {
      expect(render(operator(undefined, eq(recipe.id, 1), undefined, eq(recipe.id, 2)))).toStrictEqual({
        parameters: [1, 2],
        text: `("recipe"."id" = $1 ${name} "recipe"."id" = $2)`,
      })
    })

    it('should render a single condition as it is', () => {
      expect(render(operator(undefined, eq(recipe.id, 1)))).toStrictEqual({ parameters: [1], text: '"recipe"."id" = $1' })
    })

    it('should return undefined without condition', () => {
      expect(operator()).toBeUndefined()
      expect(operator(undefined, undefined)).toBeUndefined()
    })
  })

  describe(not, () => {
    it('should render the negated condition', () => {
      expect(render(not(or(eq(recipe.id, 1), eq(recipe.id, 2))))).toStrictEqual({
        parameters: [1, 2],
        text: 'not ("recipe"."id" = $1 or "recipe"."id" = $2)',
      })
    })
  })

  describe('typing', () => {
    const maybe = (condition: SQL<boolean>): SQL<boolean> | undefined => {
      return condition
    }

    const conditions: Array<SQL<boolean> | undefined> = []

    it('should type the result null when a condition can be, and undefined when every condition can be', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[true, null, null, false]])
        .select({
          notNull: and(eq(recipe.id, 1), maybe(eq(recipe.id, 2))),
          notNullable: not(eq(recipe.authorId, 1)),
          nullable: or(eq(recipe.id, 1), eq(recipe.authorId, 2)),
          unknown: and(eq(recipe.id, 1), sql`true`),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ notNull: boolean; notNullable: boolean | null; nullable: boolean | null; unknown: boolean; }>>()
      expectTypeOf<[
        ReturnType<typeof and<[SQL<boolean> | undefined]>>,
        ReturnType<typeof or<typeof conditions>>
      ]>().toEqualTypeOf<[
      SQL<boolean> | undefined,
      SQL<boolean> | undefined
      ]>()

      expect(rows).toStrictEqual([{ notNull: true, notNullable: null, nullable: null, unknown: false }])
    })

    it('should only accept boolean conditions', () => {
      const validExpressions = [and(...conditions), or(sql`true`, undefined), not(sql`true`), and(and(), or())]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because a number isn't a boolean
          return and(eq(recipe.id, 1), recipe.id)
        },
        () => {
        // @ts-expect-error: TS2345 because text isn't a boolean
          return or(sql<string>`'a'`)
        },
        () => {
        // @ts-expect-error: TS2345 because a number isn't a boolean
          return not(recipe.authorId)
        },
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return and(distinct(eq(recipe.id, 1)))
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(4)
    })
  })
})
