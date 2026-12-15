import { describe, expect } from 'vitest'

import { it, violations } from '../testing/schema-fixture.ts'

import type { TablePrivilege } from 'drizzle-pg-extended'

import type { TableKind } from './schema/table-kinds/table-kind.ts'

// What the runtime role may never hold on an immutable table. Only the trigger of its source writes a history table.
const FORBIDDEN_RUNTIME_PRIVILEGES: { [kind in TableKind]?: TablePrivilege[] } = {
  event: ['UPDATE', 'DELETE', 'TRUNCATE'],
  history: ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'],
  snapshot: ['UPDATE', 'DELETE', 'TRUNCATE'],
}

describe('schema privileges', () => {
  // The roles have no default privileges: a table without a declaration is usable by its owner only.
  it('should declare the privileges of every table', ({ tables }) => {
    expect(violations(tables, (table) => {
      return table.privileges !== undefined
    })).toStrictEqual([])
  })

  it('should keep immutable tables out of reach of runtime writes', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        const forbidden = table.kind === undefined ? undefined : FORBIDDEN_RUNTIME_PRIVILEGES[table.kind]

        return (table.privileges?.app_runtime ?? []).every((privilege) => {
          return forbidden?.includes(privilege) !== true
        })
      }),
    ).toStrictEqual([])
  })

  it('should let the read-only role only read', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        return (table.privileges?.app_readonly ?? []).every((privilege) => {
          return privilege === 'SELECT'
        })
      }),
    ).toStrictEqual([])
  })

  /*
   * `PUBLIC` may execute a function from its creation, and would run a `security definer` one with its owner's rights.
   * The runtime role could attach a trigger function to a temporary table.
   */
  it('should let only the roles it names execute a security definer function', ({ functions }) => {
    expect(
      functions
        .filter(({ execute, returns, security }) => {
          const forbidden = returns === 'trigger' ? ['app_readonly', 'app_runtime'] : ['app_readonly']

          return security === 'definer' && (execute === undefined || execute.some((role) => {
            return forbidden.includes(role)
          }))
        })
        .map(({ name }) => {
          return name
        }),
    ).toStrictEqual([])
  })

  // Identifying data (name, email, phone, address) lives in `<entity>_identity` tables.
  it('should keep identity tables out of reach of the read-only role', ({ tables }) => {
    expect(
      violations(tables, (table) => {
        return !table.name.endsWith('_identity') || table.privileges?.app_readonly?.length === 0
      }),
    ).toStrictEqual([])
  })
})
