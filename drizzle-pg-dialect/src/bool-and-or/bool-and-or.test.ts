import { sql } from 'drizzle-orm'
import { boolean, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { boolAnd, boolOr } from './bool-and-or.ts'

const task = pgTable('task', {
  done: boolean(),
  flags: boolean().array(),
})

describe.each([
  { name: 'bool_and', booleanAggregate: boolAnd },
  { name: 'bool_or', booleanAggregate: boolOr },
])('$name', ({ name, booleanAggregate }) => {
  describe('rendered SQL', () => {
    it('should render the call', () => {
      expect(render(booleanAggregate(task.done))).toStrictEqual({
        parameters: [],
        text: `${name}("task"."done")`,
      })
    })

    it('should render a condition, FILTER then OVER', () => {
      const expression = booleanAggregate(isNull(recipe.deletedAt))
        .filter(eq(recipe.authorId, 3))
        .over((w) => {
          return w.partitionBy(recipe.authorId)
        })

      expect(render(expression)).toStrictEqual({
        parameters: [3],
        text: `${name}("recipe"."deleted_at" is null) filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id")`,
      })
    })
  })

  describe('result', () => {
    it('should return the boolean, or null', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[true, null, false]])
        .select({
          done: booleanAggregate(task.done),
          none: booleanAggregate(task.done).filter(isNull(recipe.id)),
          windowed: booleanAggregate(isNull(recipe.deletedAt)).over(),
        })
        .from(task)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        done: boolean | null;
        none: boolean | null;
        windowed: boolean | null;
      }>>()

      expect(rows).toStrictEqual([{ done: true, none: null, windowed: false }])
    })
  })

  describe('typing', () => {
    it('should only accept booleans', () => {
      const booleanExpressions = [
        booleanAggregate(task.done),
        booleanAggregate(eq(recipe.authorId, 3)),
        booleanAggregate(sql<boolean>`${recipe.authorId} > 3`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text isn't boolean
          booleanAggregate(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because integer isn't boolean
          booleanAggregate(recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because boolean[] isn't boolean
          booleanAggregate(task.flags)
        },
        () => {
          // @ts-expect-error: TS2345 because number isn't boolean
          booleanAggregate(sql<number>`1`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT doesn't change the result
          booleanAggregate(distinct(task.done))
        },
      ]

      // ORDER BY doesn't change the result
      expectTypeOf(booleanAggregate(task.done)).not.toHaveProperty('orderBy')

      expect(booleanExpressions).toHaveLength(3)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
