// Group: what the schema files declare. The `drizzle-pg-extended` command writes it into migrations.
export { isPgExtension, pgExtension } from './pg-extension.ts'
export { isPgFunctionDefinition, pgFunction } from './pg-function.ts'
export { isPgTriggerDefinition, pgTrigger } from './pg-trigger.ts'
export { readPrivileges, TABLE_PRIVILEGES, withPrivileges } from './privileges.ts'
export { readWithoutOverlaps, withoutOverlaps } from './without-overlaps.ts'

export type { NamedReference, SqlText } from './definition-checks.ts'
export type { PgExtension, PgExtensionOptions } from './pg-extension.ts'
export type {
  FunctionArgument,
  FunctionOptions,
  FunctionReference,
  FunctionReturns,
  PgFunctionDefinition,
  SettingValue,
  SqlBody,
  TableColumn,
} from './pg-function.ts'
export type {
  ConstraintOptions,
  PgTriggerDefinition,
  RowEvent,
  TransitionTables,
  TriggerEvent,
  TriggerOptions,
  WhenRows,
} from './pg-trigger.ts'
export type { TablePrivilege, TablePrivileges } from './privileges.ts'
export type { WithoutOverlaps, WithoutOverlapsOptions } from './without-overlaps.ts'

// Group: what the command reads from the schema files, and the SQL it writes for a definition, to test them.
export { collectSqlObjects } from './collect.ts'
export { createExtensionSql } from './pg-extension-sql.ts'
export { createFunctionSql, grantExecuteSql, revokePublicExecuteSql } from './pg-function-sql.ts'
export { createTriggerSql } from './pg-trigger-sql.ts'
export { grantPrivilegesSql } from './privileges-sql.ts'
export { addWithoutOverlapsSql } from './without-overlaps-sql.ts'

export type { SqlObject } from './sql-object.ts'

// Group: to write SQL text into a definition.
export { quoteIdentifier, quoteLiteral } from './sql-text.ts'
