import { getTableConfig, integer, text } from 'drizzle-orm/pg-core'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { between, gt } from 'drizzle-pg-dialect/comparison/comparison'
import { lower } from 'drizzle-pg-dialect/lower-upper/lower-upper'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it } from 'vitest'

import { checkConstraint } from './check-constraint.ts'
import { typedPgTable } from './table-options.ts'

describe(typedPgTable, () => {
  /* eslint-disable perfectionist/sort-objects -- The order of the columns is the order of the table. */
  const columns = { rank: integer('rank').notNull(), label: text('label') }
  /* eslint-enable perfectionist/sort-objects */

  it('should give the extra config columns their SQL type', () => {
    const task = typedPgTable('task', columns, (self) => {
      return [checkConstraint('ck_task_rank', gt(add(self.rank, 1), 1))]
    })
    const [check] = getTableConfig(task).checks

    expect(check === undefined ? undefined : render(check.value)).toStrictEqual({
      parameters: [],
      text: '("task"."rank" + 1) > 1',
    })
  })

  it('should type the extra config columns as the table columns', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        return typedPgTable('task', columns, (self) => {
          return [
            // @ts-expect-error: TS2345 because a string isn't a number
            checkConstraint('ck_task_rank', between(self.rank, 'a', 'z')),
          ]
        })
      },
      () => {
        return typedPgTable('task', columns, (self) => {
          return [
            // @ts-expect-error: TS2345 because a number isn't text
            checkConstraint('ck_task_label', gt(lower(self.label), 1)),
          ]
        })
      },
    ]

    expect(invalidCalls).toHaveLength(2)
  })
})
