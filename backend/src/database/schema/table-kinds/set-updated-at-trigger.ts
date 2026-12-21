import { getTableColumns } from 'drizzle-orm'
import { pgFunction, pgTrigger, quoteIdentifier } from 'drizzle-pg-extended'

import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core'

const updatedAtFunctions = new Map<string, ReturnType<typeof setNowFunction>>()

/*
 * Skips updates that change nothing. A `BEFORE` trigger cannot read the generated columns of `NEW`, nor `NEW.*` when
 * the table has some: the condition then compares the other columns, from which the generated ones derive.
 * Reads the columns only: the extra config may reference tables not yet initialized.
 */
function changedCondition(table: PgTable) {
  const columns = Object.values(getTableColumns(table))
  const stored = columns.filter((column) => {
    return column.generated === undefined
  })

  return stored.length === columns.length
    ? 'OLD.* IS DISTINCT FROM NEW.*'
    : stored.map(({ name }) => {
        return `OLD.${quoteIdentifier(name)} IS DISTINCT FROM NEW.${quoteIdentifier(name)}`
      }).join(' OR ')
}

// Whether the table has an `updatedAt` column, as `updatedAtColumn()` adds it.
function hasUpdatedAt(table: PgTable): table is PgTable & { updatedAt: AnyPgColumn; } {
  return getTableColumns(table).updatedAt !== undefined
}

function setNowFunction(columnName: string) {
  return pgFunction(`set_${columnName}`, {
    body: `BEGIN
  NEW.${quoteIdentifier(columnName)} := now();
  RETURN NEW;
END;`,
    language: 'plpgsql',
    returns: 'trigger',
  })
}

function setUpdatedAtTrigger<TTable extends PgTable & { updatedAt: AnyPgColumn; }>(table: TTable) {
  return pgTrigger('set_updated_at', {
    events: ['update'],
    forEach: 'row',
    function: updatedAtFunction(table.updatedAt),
    table,
    timing: 'before',
    when: changedCondition(table),
  })
}

// Sets the column to `now()`. One function per column name, shared by the tables that have that column.
function updatedAtFunction(column: AnyPgColumn) {
  const known = updatedAtFunctions.get(column.name)

  if (known !== undefined) {
    return known
  }

  const definition = setNowFunction(column.name)

  updatedAtFunctions.set(column.name, definition)

  return definition
}

export {
  hasUpdatedAt,
  setUpdatedAtTrigger,
  updatedAtFunction,
}
