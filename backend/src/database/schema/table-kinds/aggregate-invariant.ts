import { getTableName, sql } from 'drizzle-orm'
import { pgFunction, pgTrigger } from 'drizzle-pg-extended'

import { rootColumnOf } from './aggregate-root.ts'
import { objectName } from './object-names.ts'

import type { SQL } from 'drizzle-orm'
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core'

import type { AggregateRoot } from './aggregate-root.ts'

export type AggregateInvariantOptions = {
  // Holds for the aggregate whose root id is `rootId`.
  check: (rootId: SQL) => SQL;
  // The components the invariant reads: a change to any of them checks it again.
  components: PgTable[];
}

/*
 * A rule over a whole aggregate (at least one unit, contiguous positions), checked at commit, once the root and its
 * components are all written. A deleted root is not checked.
 * The constraint triggers share the name of the constraint: one on the root, then one on each component.
 * `export const [ingredientHasUnitFunction, ingredientHasUnitTriggers] = pgAggregateInvariant(ingredientTable, 'has_unit', { … })`
 */
export function pgAggregateInvariant(root: AggregateRoot, name: string, { check, components }: AggregateInvariantOptions) {
  const constraintName = objectName('ck', root, name)
  const checkRoot = checkFunction({ constraintName, name: `${getTableName(root)}_${name}`, check, root })

  // Passes `rootColumn`, the column of `table` that holds the root id, to `checkRoot`.
  const constraintTrigger = (table: PgTable, events: ReadonlyArray<'delete' | 'insert' | 'update'>, rootColumn: AnyPgColumn) => {
    return pgTrigger(constraintName, {
      arguments: [rootColumn],
      constraint: { deferrable: 'initially deferred' },
      events,
      function: checkRoot,
      table,
      timing: 'after',
    })
  }

  return [
    checkRoot,
    [
      // A root saved without any component fires only its own trigger.
      constraintTrigger(root, ['insert', 'update'], root.id),
      ...components.map((component) => {
        return constraintTrigger(component, ['insert', 'update', 'delete'], rootColumnOf(root, component))
      }),
    ],
  ] as const
}

/*
 * Each changed row names its root; the trigger passes the column that holds it. A component's root never changes:
 * its root column is part of its key.
 */
function checkFunction({ constraintName, name, check, root }: { check: AggregateInvariantOptions['check']; constraintName: string; name: string; root: AggregateRoot; }) {
  const rootName = getTableName(root)

  return pgFunction(name, {
    body: sql`DECLARE
  changed jsonb;
  root_id ${sql.identifier(rootName)}.${sql.identifier(root.id.name)}%TYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    changed := to_jsonb(OLD);
  ELSE
    changed := to_jsonb(NEW);
  END IF;
  root_id := changed ->> TG_ARGV[0];
  IF NOT EXISTS (SELECT 1 FROM ${root} WHERE ${root.id} = root_id) THEN
    RETURN NULL;
  END IF;
  IF NOT (${check(sql.raw('root_id'))}) THEN
    RAISE EXCEPTION USING
      ERRCODE = 'check_violation',
      CONSTRAINT = ${constraintName},
      TABLE = ${rootName},
      MESSAGE = format('%s %s breaks %s', ${rootName}, root_id, ${constraintName});
  END IF;
  RETURN NULL;
END;`,
    language: 'plpgsql',
    returns: 'trigger',
  })
}
