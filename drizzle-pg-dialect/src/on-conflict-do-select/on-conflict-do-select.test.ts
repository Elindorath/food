import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { isNotNull } from '../is-null/is-null.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { insertValues } from '../row-values/row-values.ts'
import { databaseReturning, event, recipe } from '../test-utilities.ts'

import { old, onConflictDoSelect } from './on-conflict-do-select.ts'

const database = databaseReturning([])
const row = { id: 1, createdAt: new Date(0), tags: [], title: 'a' }

describe(onConflictDoSelect, () => {
  describe('rendered SQL', () => {
    it('should return the conflicting row', () => {
      const query = onConflictDoSelect(database.insert(recipe).values(insertValues(recipe, row)), recipe, { target: recipe.id })
        .returning({ id: recipe.id, replayed: isNotNull(old(recipe.id)) })
        .toSQL()

      expect(query.sql).toMatch(/on conflict \("id"\) do select returning "id", "old"\."id" is not null$/u)
    })

    it('should lock and filter the conflicting row of a partial index', () => {
      const query = onConflictDoSelect(database.insert(recipe).values(insertValues(recipe, row)), recipe, {
        lock: 'key share',
        target: [recipe.title, recipe.authorId],
        targetWhere: eq(recipe.price, '0'),
        where: eq(recipe.authorId, 2),
      })
        .returning()
        .toSQL()

      expect(query.sql).toContain('on conflict ("title","author_id") where "recipe"."price" = $')
      expect(query.sql).toMatch(/ do select for key share where "recipe"\."author_id" = \$\d+ returning /u)
    })
  })

  describe('typing', () => {
    it('should only leave .returning(), which do select requires', () => {
      const query = onConflictDoSelect(database.insert(recipe).values(insertValues(recipe, row)), recipe, { target: recipe.id })

      expectTypeOf(query).toHaveProperty('returning')
      expectTypeOf(query).not.toHaveProperty('execute')
    })

    it('should only accept a target, conditions and a lock of the table', () => {
      const insert = database.insert(recipe).values(insertValues(recipe, row))
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2322 because a column of another table
          return onConflictDoSelect(insert, recipe, { target: event.id })
        },
        () => {
          // @ts-expect-error: TS2322 because text isn't a condition
          return onConflictDoSelect(insert, recipe, { target: recipe.id, where: lower(recipe.title) })
        },
        () => {
          // @ts-expect-error: TS2322 because not a row lock
          return onConflictDoSelect(insert, recipe, { lock: 'nowait', target: recipe.id })
        },
      ]

      expect(invalidCalls).toHaveLength(3)
    })
  })
})
