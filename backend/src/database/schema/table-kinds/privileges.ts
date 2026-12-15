import type { TablePrivileges as RolePrivileges } from 'drizzle-pg-extended'

import type { TableKind } from './table-kind.ts'

// The roles that get privileges on the tables. `app_migrator` owns the tables and keeps every privilege.
type Role = 'app_readonly' | 'app_runtime'

// The privileges of every role on a table: a role with an empty list has none.
type TablePrivileges = RolePrivileges<Role>

const READ_WRITE: TablePrivileges = { app_readonly: ['SELECT'], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] }
const INSERT_ONLY: TablePrivileges = { app_readonly: ['SELECT'], app_runtime: ['SELECT', 'INSERT'] }

// What a table of each kind grants, unless it declares otherwise.
const KIND_PRIVILEGES: { readonly [kind in TableKind]: TablePrivileges } = {
  association: READ_WRITE,
  component: READ_WRITE,
  derived: READ_WRITE,
  entity: READ_WRITE,
  ephemeral: READ_WRITE,
  event: INSERT_ONLY,
  extension: READ_WRITE,
  // Only its `security definer` trigger writes it.
  history: { app_readonly: ['SELECT'], app_runtime: ['SELECT'] },
  link: READ_WRITE,
  reference: READ_WRITE,
  snapshot: INSERT_ONLY,
  temporal: READ_WRITE,
}

export {
  KIND_PRIVILEGES,
}
export type {
  Role,
  TablePrivileges,
}
