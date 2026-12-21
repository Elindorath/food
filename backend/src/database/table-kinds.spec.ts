import { getTableName } from 'drizzle-orm'
import { describe, expect } from 'vitest'

import { column, it, primaryKeyColumns, violations } from '../testing/schema-fixture.ts'
import type { SchemaTable } from '../testing/schema-fixture.ts'

// No foreign key action can modify an immutable table: a write elsewhere would rewrite or remove its rows.
const PASSIVE_ACTIONS = new Set(['no action', 'restrict', undefined])

// A component's foreign key to its root: on the first column of its key, in cascade.
function rootForeignKey(table: SchemaTable) {
  const [firstKeyColumn] = primaryKeyColumns(table)

  return table.config.foreignKeys.find((foreignKey) => {
    const columns = foreignKey.reference().columns

    return foreignKey.onDelete === 'cascade' && columns.length === 1 && columns[0]?.name === firstKeyColumn
  })
}

// Each table follows the rules of the category declared in its comment.
describe('table kinds', () => {
  it('should declare a category on every table', ({ tables }) => {
    expect(violations(tables, (table) => {
      return table.kind !== undefined
    })).toStrictEqual([])
  })

  it('should number transitions per subject', ({ tables }) => {
    expect(
      violations(
        tables,
        (table) => {
          return column(table, 'sequence') === undefined
            || table.config.uniqueConstraints.some((constraint) => {
              const names = constraint.columns.map((candidate) => {
                return candidate.name
              })

              return names.length === 2 && names[1] === 'sequence'
            })
        },
        ['event'],
      ),
    ).toStrictEqual([])
  })

  it('should lease the rows of ephemeral queues', ({ tables }) => {
    expect(
      violations(
        tables,
        (table) => {
          return column(table, 'processed_at') === undefined || column(table, 'locked_until') !== undefined
        },
        ['ephemeral'],
      ),
    ).toStrictEqual([])
  })

  it('should declare the non-overlap key of temporal tables', ({ tables }) => {
    expect(violations(tables, (table) => {
      return table.withoutOverlaps.length === 1
    }, ['temporal'])).toStrictEqual([])
  })

  it('should let no foreign key action modify event, history and snapshot tables', ({ tables }) => {
    expect(
      tables
        .filter((table) => {
          return table.kind === 'event' || table.kind === 'history' || table.kind === 'snapshot'
        })
        .flatMap((table) => {
          return table.config.foreignKeys
            .filter((foreignKey) => {
              return !PASSIVE_ACTIONS.has(foreignKey.onDelete) || !PASSIVE_ACTIONS.has(foreignKey.onUpdate)
            })
            .map((foreignKey) => {
              return `${table.name} (${foreignKey.getName()})`
            })
        }),
    ).toStrictEqual([])
  })

  it('should capture the whole aggregate in the history of its root', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        const { capture } = table

        return capture === undefined
          ? []
          : tables
              .filter(
                (component) => {
                  const root = component.kind === 'component' ? rootForeignKey(component) : undefined

                  return root !== undefined && getTableName(root.reference().foreignTable) === capture.source
                },
              )
              .filter((component) => {
                return !capture.components.includes(component.name)
              })
              .map((component) => {
                return `${table.name} (${component.name})`
              })
      }),
    ).toStrictEqual([])
  })

  // `(root, key)`, or `(root)` for a component of cardinality 1.
  it('should key components by their root, without timestamps', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        return (
          [1, 2].includes(primaryKeyColumns(table).length)
          && rootForeignKey(table) !== undefined
          && column(table, 'created_at') === undefined
          && column(table, 'updated_at') === undefined
        )
      }, ['component']),
    ).toStrictEqual([])
  })
})
