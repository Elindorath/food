import { Buffer } from 'node:buffer'

import { is, SQL } from 'drizzle-orm'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect } from 'vitest'

import { it } from '../testing/schema-fixture.ts'
import type { SchemaTable } from '../testing/schema-fixture.ts'

import { MAX_IDENTIFIER_BYTES } from './schema/table-kinds/object-names.ts'

import type { NamePrefix } from './schema/table-kinds/object-names.ts'

/*
 * Types without a default btree or hash operator class: `when (old.* is distinct from new.*)` cannot compare them.
 * A domain or a type of a `customType` is checked under the name it gives.
 */
const TYPES_WITHOUT_EQUALITY = new Set([
  'box',
  'circle',
  'json',
  'line',
  'lseg',
  'path',
  'pg_snapshot',
  'point',
  'polygon',
  'txid_snapshot',
  'xml',
])

// `numeric(10, 2)[]` becomes `numeric`.
function baseType(sqlType: string) {
  return sqlType
    .toLowerCase()
    .replace(/(?:\[\d*\])+$/u, '')
    .replace(/^(?<name>[^(]*)\(.*\)$/u, '$<name>')
    .trim()
}

// Every name the table gives Postgres, with the prefix it takes. An inline primary key gets `<table>_pkey`.
function objectNames(table: SchemaTable): Array<[NamePrefix, string]> {
  const { config } = table

  return [
    ...config.columns.filter((candidate) => {
      return candidate.primary
    }).map((): [NamePrefix, string] => {
      return ['pk', `${table.name}_pkey`]
    }),
    ...config.primaryKeys.map((key): [NamePrefix, string] => {
      return ['pk', key.getName()]
    }),
    ...config.foreignKeys.map((foreignKey): [NamePrefix, string] => {
      return ['fk', foreignKey.getName()]
    }),
    ...config.uniqueConstraints.map((constraint): [NamePrefix, string] => {
      return ['uq', constraint.getName() ?? '']
    }),
    ...config.columns
      .filter((candidate) => {
        return candidate.isUnique
      })
      .map((candidate): [NamePrefix, string] => {
        return ['uq', candidate.uniqueName ?? '']
      }),
    ...config.checks.map((constraint): [NamePrefix, string] => {
      return ['ck', constraint.name]
    }),
    ...config.indexes.map((tableIndex): [NamePrefix, string] => {
      return ['ix', tableIndex.config.name ?? '']
    }),
    ...table.withoutOverlaps.map(({ name, constraint }): [NamePrefix, string] => {
      return [constraint === 'unique' ? 'uq' : 'pk', name]
    }),
  ]
}

describe('schema SQL', () => {
  it('should find the schema tables and functions', ({ functions, tables }) => {
    expect(tables.length).toBeGreaterThan(0)
    expect(functions.length).toBeGreaterThan(0)
  })

  // drizzle-kit writes an SQL default without its parameters, and other values without their column encoder.
  it('should write column defaults as SQL without parameters, or as strings, numbers or booleans', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        return table.config.columns
          .filter(({ default: value }: { default: unknown; }) => {
            return is(value, SQL)
              ? render(value).parameters.length > 0
              : (value !== undefined && !['boolean', 'number', 'string'].includes(typeof value))
          })
          .map((tableColumn) => {
            return `${table.name} (${tableColumn.name})`
          })
      }),
    ).toStrictEqual([])
  })

  /*
   * `drizzle-kit` writes the text of a check constraint, of a partial index condition or of an index expression without
   * its parameters.
   */
  it('should write the values of check constraints, partial index conditions and index expressions as literals', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        return [
          ...table.config.checks
            .filter((constraint) => {
              return render(constraint.value).parameters.length > 0
            })
            .map((constraint) => {
              return `${table.name} (${constraint.name})`
            }),
          ...table.config.indexes
            .filter(({ config }) => {
              return [config.where, ...config.columns].some((part) => {
                return is(part, SQL) && render(part).parameters.length > 0
              })
            })
            .map(({ config }) => {
              return `${table.name} (${config.name ?? 'unnamed index'})`
            }),
        ]
      }),
    ).toStrictEqual([])
  })

  it('should name constraints and indexes by their kind and table', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        return objectNames(table)
          .filter(([prefix, name]) => {
            const isPrefixed = prefix === 'pk' ? name === `pk_${table.name}` : name.startsWith(`${prefix}_${table.name}_`)

            return !isPrefixed || Buffer.byteLength(name, 'utf8') > MAX_IDENTIFIER_BYTES
          })
          .map(([, name]) => {
            return `${table.name} (${name})`
          })
      }),
    ).toStrictEqual([])
  })

  it('should store only types that can be compared for equality', ({ tables }) => {
    expect(
      tables.flatMap((table) => {
        return table.config.columns
          .filter((candidate) => {
            return TYPES_WITHOUT_EQUALITY.has(baseType(candidate.getSQLType()))
          })
          .map((candidate) => {
            return `${table.name}.${candidate.name} (${candidate.getSQLType()})`
          })
      }),
    ).toStrictEqual([])
  })
})
