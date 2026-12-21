import { assertIdentifierName, assertOneOf, fail, isRecord } from './definition-checks.ts'

import type { PgTable } from 'drizzle-orm/pg-core'

// The privileges `GRANT` gives on a table, PostgreSQL 18.
const TABLE_PRIVILEGES = [
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'TRUNCATE',
  'REFERENCES',
  'TRIGGER',
  'MAINTAIN',
] as const

type TablePrivilege = typeof TABLE_PRIVILEGES[number]

// The privileges of each role on a table: a role with an empty list has none.
type TablePrivileges<TRole extends string = string> = { readonly [role in TRole]: readonly TablePrivilege[] }

// Registered, so that every copy of this module reads the privileges the others declared.
const PRIVILEGES = Symbol.for('drizzle-pg-extended:privileges')

const ALLOWED_PRIVILEGES: ReadonlySet<string> = new Set(TABLE_PRIVILEGES)

function hasPrivileges(table: PgTable): table is PgTable & { readonly [PRIVILEGES]: TablePrivileges; } {
  return Object.hasOwn(table, PRIVILEGES)
}

// `undefined` for a table `withPrivileges()` was not given.
function readPrivileges(table: PgTable): TablePrivileges | undefined {
  return hasPrivileges(table) ? table[PRIVILEGES] : undefined
}

function validatePrivileges(privileges: unknown) {
  if (!isRecord(privileges)) {
    fail('withPrivileges', 'privileges must be an object of role names to privilege lists')
  }

  for (const [role, list] of Object.entries(privileges)) {
    validateRolePrivileges(role, list)
  }
}

function validateRolePrivileges(role: string, list: unknown) {
  assertIdentifierName(role, 'withPrivileges role')

  if (!Array.isArray(list)) {
    fail(`withPrivileges role ${role}`, 'must list its privileges')
  }

  for (const privilege of list as unknown[]) {
    assertOneOf(privilege, ALLOWED_PRIVILEGES, `withPrivileges role ${role} privilege`)
  }

  const listed = new Set(list)

  if (listed.size !== list.length) {
    fail(`withPrivileges role ${role}`, `lists a privilege twice: ${list.join(', ')}`)
  }
}

/**
 * The privileges of the roles a table names, written into migrations by `drizzle-pg-extended`: a role gets exactly
 * these, and loses them all when the table no longer names it. The roles it does not name are left as they are.
 * `export const recipe = withPrivileges(pgTable('recipe', { … }), { app: ['SELECT', 'INSERT'], reporting: ['SELECT'] })`
 */
function withPrivileges<TTable extends PgTable, TRole extends string>(
  table: TTable,
  privileges: TablePrivileges<TRole>,
): TTable {
  validatePrivileges(privileges)

  const copy = Object.freeze(
    Object.fromEntries(Object.entries(privileges as TablePrivileges).map(([role, list]) => {
      return [role, Object.freeze([...list])]
    })),
  ) as TablePrivileges

  Object.assign(table, { [PRIVILEGES]: copy })

  return table
}

export { readPrivileges, TABLE_PRIVILEGES, withPrivileges }
export type { TablePrivilege, TablePrivileges }
