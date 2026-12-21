import { getTableConfig, index, integer, pgTable, text } from 'drizzle-orm/pg-core'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { lower } from 'drizzle-pg-dialect/lower-upper/lower-upper'
import { recipe, render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it } from 'vitest'

import { partialIndexCondition } from './partial-index-condition.ts'

describe(partialIndexCondition, () => {
  it('should write its values as literals, as drizzle-kit reads the index condition text only', () => {
    const task = pgTable('task', { id: integer('id').notNull(), status: text('status').notNull() }, (table) => {
      return [
        index('ix_task_id').on(table.id).where(partialIndexCondition(eq(table.status, 'pending'))),
      ]
    })
    const where = getTableConfig(task).indexes[0]?.config.where

    expect(where === undefined ? undefined : render(where)).toStrictEqual({
      parameters: [],
      text: `"task"."status" = 'pending'`,
    })
  })

  it('should only accept a boolean condition', () => {
    // eslint-disable-next-line unicorn/consistent-function-scoping -- The ts-expect-error directive is the real test here
    const invalidCall = () => {
      // @ts-expect-error: TS2345 because text isn't a boolean
      return partialIndexCondition(lower(recipe.title))
    }

    expect(invalidCall).toBeTypeOf('function')
  })
})
