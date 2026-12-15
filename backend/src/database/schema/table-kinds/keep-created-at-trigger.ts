import { isDistinctFrom } from 'drizzle-pg-dialect/comparison/comparison'
import { pgFunction, pgTrigger } from 'drizzle-pg-extended'

import type { AnyPgColumn, PgTableWithColumns } from 'drizzle-orm/pg-core'

const rejectCreatedAtChange = pgFunction('reject_created_at_change', {
  body: `BEGIN
  RAISE EXCEPTION '%.created_at cannot change', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END;`,
  language: 'plpgsql',
  returns: 'trigger',
})

// A table with `created_at`, its other columns left out: `when` then reads `createdAt` from the rows.
type WithCreatedAt = PgTableWithColumns<{
  columns: { createdAt: AnyPgColumn; };
  dialect: 'pg';
  name: string;
  schema: string | undefined;
}>

// Fails an update that changes `created_at`; sending its current value is allowed.
export function keepCreatedAtTrigger<TTable extends WithCreatedAt>(table: TTable) {
  return pgTrigger('keep_created_at', {
    columns: [table.createdAt.name],
    events: ['update'],
    forEach: 'row',
    function: rejectCreatedAtChange,
    table,
    timing: 'before',
    when: ({ NEW: after, OLD: before }) => {
      return isDistinctFrom(before.createdAt, after.createdAt)
    },
  })
}
