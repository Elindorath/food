import { getTableConfig, index, integer, pgTable } from 'drizzle-orm/pg-core'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect } from 'vitest'

import { it, primaryKeyColumns, violations } from '../testing/schema-fixture.ts'
import type { SchemaTable } from '../testing/schema-fixture.ts'

import { partialIndexCondition } from './schema/table-kinds/partial-index-condition.ts'

import type { Index } from 'drizzle-orm/pg-core'

/*
 * A partial index serves a foreign key only when its predicate is `column IS NOT NULL` on its single column:
 * the planner cannot prove any other predicate from the lookup of a referenced row.
 */
function canServeForeignKey(candidate: Index, columns: string[]) {
  const { where } = candidate.config

  if (where === undefined) {
    return true
  }

  const predicate = render(where)
    .text.replaceAll(/"\w+"\./gu, '')
    .replace(/^\((?<inner>.*)\)$/u, '$<inner>')
    .toLowerCase()

  const [single, ...others] = columns

  return single !== undefined && others.length === 0 && predicate === `"${single}" is not null`
}

/*
 * Column lists of the indexes Postgres builds: indexes, primary key, unique constraints, those `WITHOUT OVERLAPS`.
 * `isCounted` picks the declared indexes to count.
 */
function indexedColumnLists(table: SchemaTable, isCounted: (candidate: Index) => boolean = () => {
  return true
}) {
  return [
    ...table.withoutOverlaps.map(({ columns, period }) => {
      return [...columns, period]
    }),
    ...table.config.indexes
      .filter((candidate) => {
        return isCounted(candidate)
      })
      .map((candidate) => {
        return candidate.config.columns.map((indexed) => {
          return 'name' in indexed ? indexed.name : undefined
        })
      }),
    primaryKeyColumns(table),
    ...table.config.uniqueConstraints.map((constraint) => {
      return constraint.columns.map((candidate) => {
        return candidate.name
      })
    }),
    ...table.config.columns.filter((candidate) => {
      return candidate.isUnique
    }).map((candidate) => {
      return [candidate.name]
    }),
  ]
}

describe('schema indexes', () => {
  it('should index every foreign key', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        return table.config.foreignKeys
          .map((foreignKey) => {
            return foreignKey.reference().columns.map((candidate) => {
              return candidate.name
            })
          })
          .filter(
            (columns) => {
              return indexedColumnLists(table, (candidate) => {
                return canServeForeignKey(candidate, columns)
              }).every((indexed) => {
                return columns.some((name) => {
                  return !indexed.slice(0, columns.length).includes(name)
                })
              })
            },
          )
          .map((columns) => {
            return `${table.name} (${columns.join(', ')})`
          })
      }),
    ).toStrictEqual([])
  })

  it('should index link tables in both directions', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        const reversed = primaryKeyColumns(table).toReversed()

        return indexedColumnLists(table).some(
          (indexed) => {
            return indexed.length === reversed.length && indexed.every((name, position) => {
              return name === reversed[position]
            })
          },
        )
      }, ['link']),
    ).toStrictEqual([])
  })

  // `purgeExpiredRows()` reads them by `expires_at`.
  it('should index the purge of ephemeral tables', ({ tables }) => {
    expect(
      violations(
        tables,
        (table) => {
          return indexedColumnLists(table).some((indexed) => {
            return indexed[0] === 'expires_at'
          })
        },
        ['ephemeral'],
      ),
    ).toStrictEqual([])
  })

  describe('canServeForeignKey', () => {
    const comment = pgTable(
      'comment',
      { orderId: integer('order_id'), postId: integer('post_id'), position: integer('position') },
      (table) => {
        return [
          index('full').on(table.postId),
          index('not_null').on(table.postId).where(partialIndexCondition(isNotNull(table.postId))),
          index('other_predicate').on(table.postId).where(partialIndexCondition(isNull(table.orderId))),
          index('two_columns').on(table.postId, table.orderId).where(partialIndexCondition(isNotNull(table.postId))),
        ]
      },
    )
    const indexes = new Map(getTableConfig(comment).indexes.map((candidate) => {
      return [candidate.config.name, candidate]
    }))

    it.for([
      { name: 'full', columns: ['post_id'], serves: true },
      { name: 'not_null', columns: ['post_id'], serves: true },
      { name: 'not_null', columns: ['order_id'], serves: false },
      { name: 'other_predicate', columns: ['post_id'], serves: false },
      { name: 'two_columns', columns: ['post_id', 'order_id'], serves: false },
    ])('should tell whether $name serves the foreign key on $columns: $serves', ({ name, columns, serves }) => {
      const candidate = indexes.get(name)

      expect(candidate && canServeForeignKey(candidate, columns)).toBe(serves)
    })
  })
})
