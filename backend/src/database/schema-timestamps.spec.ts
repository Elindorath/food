import { describe, expect } from 'vitest'

import { column, it, violations } from '../testing/schema-fixture.ts'
import type { SchemaTable } from '../testing/schema-fixture.ts'

import { updatedAtFunction } from './schema/table-kinds/set-updated-at-trigger.ts'

const REJECT_CREATED_AT_CHANGE = 'reject_created_at_change'

// `timestamptz`, with or without a precision.
const TIMESTAMPTZ = /^(?:timestamp(?:\s*\(\d+\))? with time zone|timestamptz(?:\s*\(\d+\))?)$/u

function hasTrigger(table: SchemaTable, functionName: string) {
  return table.triggers.some((trigger) => {
    return trigger.function.name === functionName
  })
}

describe('schema timestamps', () => {
  it('should maintain every updated_at with its trigger', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        const updatedAt = column(table, 'updated_at')

        return (
          updatedAt === undefined || table.triggers.some((trigger) => {
            return trigger.function === updatedAtFunction(updatedAt)
          })
        )
      }),
    ).toStrictEqual([])
  })

  it('should keep created_at on updatable tables', ({ tables }) => {
    expect(
      violations(
        tables,
        (table) => {
          return column(table, 'created_at') === undefined
            || column(table, 'updated_at') === undefined
            || hasTrigger(table, REJECT_CREATED_AT_CHANGE)
        },
      ),
    ).toStrictEqual([])
  })

  // `set_updated_at` makes every update of a table without it fail.
  it('should give entity, association and extension tables an updated_at timestamptz not null', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        const updatedAt = column(table, 'updated_at')

        return updatedAt !== undefined && updatedAt.notNull && TIMESTAMPTZ.test(updatedAt.getSQLType())
      }, ['entity', 'association', 'extension']),
    ).toStrictEqual([])
  })

  // Their rows are inserted, and a temporal row changes only to close its period.
  it('should give event, temporal, history and snapshot tables no updated_at', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        return column(table, 'updated_at') === undefined
      }, ['event', 'temporal', 'history', 'snapshot']),
    ).toStrictEqual([])
  })
})
