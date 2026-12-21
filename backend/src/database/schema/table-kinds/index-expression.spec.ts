import { is, SQL } from 'drizzle-orm'
import { getTableConfig, index, pgTable, text } from 'drizzle-orm/pg-core'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it } from 'vitest'

import { indexExpression } from './index-expression.ts'

describe(indexExpression, () => {
  it('should write its values as literals, as drizzle-kit reads the index expression text only', () => {
    const task = pgTable('task', { label: text('label') }, (table) => {
      return [
        index('ix_task_label').on(indexExpression(coalesce(table.label, 'none'))),
      ]
    })
    const [expression] = getTableConfig(task).indexes[0]?.config.columns ?? []

    expect(is(expression, SQL) ? render(expression) : expression).toStrictEqual({
      parameters: [],
      text: `coalesce("task"."label", 'none')`,
    })
  })
})
