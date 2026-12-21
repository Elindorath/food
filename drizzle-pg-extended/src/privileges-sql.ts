import { qualifiedTableName, quoteIdentifier } from './sql-text.ts'

import type { PgTable } from 'drizzle-orm/pg-core'

import type { TablePrivilege } from './privileges.ts'

// Gives the role exactly these privileges, whatever it held before.
function grantPrivilegesSql(table: PgTable, role: string, privileges: readonly TablePrivilege[]) {
  return [
    revokePrivilegesSql(table, role),
    ...(privileges.length === 0
      ? []
      : [`GRANT ${privileges.join(', ')} ON ${qualifiedTableName(table)} TO ${quoteIdentifier(role)};`]),
  ]
}

// Takes back every privilege the role holds on the table, those granted outside the migrations included.
function revokePrivilegesSql(table: PgTable, role: string) {
  return `REVOKE ALL ON ${qualifiedTableName(table)} FROM ${quoteIdentifier(role)};`
}

export { grantPrivilegesSql, revokePrivilegesSql }
