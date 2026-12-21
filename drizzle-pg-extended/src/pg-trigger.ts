import { frozenCopy } from './definition-checks.ts'
import { validatePgTrigger } from './validate-pg-trigger.ts'

import type { SQL } from 'drizzle-orm'
import type { PgColumn, PgTable, PgView } from 'drizzle-orm/pg-core'

import type { NamedReference, SqlText } from './definition-checks.ts'
import type { FunctionReference, PgFunctionDefinition } from './pg-function.ts'

type ColumnOf<TTable extends PgTable> = string | TTable['_']['columns'][keyof TTable['_']['columns']]

type ConstraintOptions = {
  // Absent: `NOT DEFERRABLE`.
  readonly deferrable?: 'initially deferred' | 'initially immediate';
  // `FROM`: the table referenced by the foreign key the trigger implements.
  readonly from?: NamedReference | PgTable;
}

// `CREATE CONSTRAINT TRIGGER`: `AFTER`, row-level, on a plain table, without `OR REPLACE` nor transition tables.
type ConstraintTrigger<TTable extends PgTable, TEvent extends TriggerEvent> = Execute
  & OnTable<TTable> & {
    readonly constraint: true | ConstraintOptions;
    readonly events: ReadonlyArray<RowEvent & TEvent>;
    readonly timing: 'after';
    readonly columns?: UpdateColumns<TTable, TEvent>;
    readonly forEach?: 'row';
    readonly orReplace?: never;
    readonly referencing?: never;
    readonly when?: SqlText | WhenCallback<TTable, TEvent>;
  }

type Execute = {
  // `EXECUTE FUNCTION`: a function taking no arguments and returning `trigger`.
  readonly function: FunctionReference | PgFunctionDefinition<readonly [], 'trigger'>;
  // Passed as text in `TG_ARGV`. A column is passed as its database name.
  readonly arguments?: ReadonlyArray<number | string | PgColumn>;
}

// `INSTEAD OF` on a view: row-level only, without `WHEN` nor `UPDATE OF` columns.
type InsteadOfTrigger<TEvent extends TriggerEvent> = Execute
  & OnView
  & Replaceable & {
    readonly events: ReadonlyArray<RowEvent & TEvent>;
    readonly timing: 'instead of';
    readonly columns?: never;
    readonly forEach?: 'row';
    readonly referencing?: never;
    readonly when?: never;
  }

// A statement-level `WHEN` cannot read the rows.
type Level<TTable extends PgTable, TEvent extends TriggerEvent> =
  | { readonly forEach: 'row'; readonly when?: SqlText | WhenCallback<TTable, TEvent>; }
  | { readonly forEach: 'statement'; readonly when?: SqlText; }

type OnForeignTable = { readonly foreignTable: NamedReference; readonly table?: never; readonly view?: never; }

type OnTable<TTable extends PgTable> = { readonly table: NamedReference | TTable; readonly foreignTable?: never; readonly view?: never; }

type OnView = { readonly view: NamedReference | PgView; readonly foreignTable?: never; readonly table?: never; }

type Replaceable = { readonly constraint?: never; readonly orReplace?: boolean; }

type RowEvent = 'delete' | 'insert' | 'update'

type RowReferences<TTable extends PgTable> = { readonly [Key in keyof TTable['$inferSelect'] & string]: SQL }

// `BEFORE` or `AFTER` on a table or a foreign table. `truncate` is statement-level only.
type TableTrigger<TTable extends PgTable, TEvent extends TriggerEvent> = (
    | (Level<TTable, TEvent> & { readonly events: ReadonlyArray<RowEvent & TEvent>; })
    | { readonly events: readonly TEvent[]; readonly forEach: 'statement'; readonly when?: SqlText; }
  )
  & Execute
  & (OnForeignTable | OnTable<TTable>) & Replaceable & {
    readonly timing: 'after' | 'before';
    readonly columns?: UpdateColumns<TTable, TEvent>;
    readonly referencing?: never;
  }

// `OLD TABLE` holds the rows before an update or delete, `NEW TABLE` the rows after an insert or update.
type TransitionTables<TEvent extends RowEvent> = TEvent extends 'insert'
  ? { readonly new: string; readonly old?: never; }
  : TEvent extends 'delete'
    ? { readonly old: string; readonly new?: never; }
    : { readonly new: string; readonly old?: string; } | { readonly old: string; readonly new?: string; }

// `AFTER` on a plain table, with transition tables: a single event, and no `UPDATE OF` columns.
type TransitionTrigger<TTable extends PgTable, TEvent extends TriggerEvent> = Execute
  & Level<TTable, TEvent>
  & OnTable<TTable> & Replaceable & {
    readonly events: readonly [RowEvent & TEvent];
    readonly referencing: TransitionTables<RowEvent & TEvent>;
    readonly timing: 'after';
    readonly columns?: never;
  }

type TriggerEvent = 'truncate' | RowEvent

type TriggerOptions<TTable extends PgTable = PgTable, TEvent extends TriggerEvent = TriggerEvent> =
  | ConstraintTrigger<TTable, TEvent>
  | InsteadOfTrigger<TEvent>
  | TableTrigger<TTable, TEvent>
  | TransitionTrigger<TTable, TEvent>
  | ViewStatementTrigger<TTable, TEvent>

// `UPDATE OF …`: only when `update` is one of the events.
type UpdateColumns<TTable extends PgTable, TEvent extends TriggerEvent> = 'update' extends TEvent
  ? readonly [ColumnOf<TTable>, ...Array<ColumnOf<TTable>>]
  : never

// `BEFORE` or `AFTER` on a view: statement-level only.
type ViewStatementTrigger<TTable extends PgTable, TEvent extends TriggerEvent> = Execute
  & OnView
  & Replaceable & {
    readonly events: ReadonlyArray<RowEvent & TEvent>;
    readonly forEach: 'statement';
    readonly timing: 'after' | 'before';
    readonly columns?: UpdateColumns<TTable, TEvent>;
    readonly referencing?: never;
    readonly when?: SqlText;
  }

type WhenCallback<TTable extends PgTable, TEvent extends TriggerEvent> = {
  // eslint-disable-next-line @typescript-eslint/method-signature-style -- A method, so that its parameter is checked bivariantly.
  bivariant(rows: WhenRows<TTable, TEvent>): SqlText;
}['bivariant']

// An `insert` trigger has no `OLD`, a `delete` trigger no `NEW`.
type WhenRows<TTable extends PgTable, TEvent extends TriggerEvent> = ('delete' extends TEvent ? object : { readonly NEW: RowReferences<TTable>; })
  & ('insert' extends TEvent
    ? object
    : { readonly OLD: RowReferences<TTable>; })

// Registered, so that every copy of this module recognizes the definitions of the others.
const PG_TRIGGER = Symbol.for('drizzle-pg-extended:pgTrigger')

type PgTriggerDefinition<
  TTable extends PgTable = PgTable,
  TEvent extends TriggerEvent = TriggerEvent
> = TriggerOptions<TTable, TEvent> & {
  readonly name: string;
  readonly [PG_TRIGGER]: true;
}

function isPgTriggerDefinition(value: unknown): value is PgTriggerDefinition {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, PG_TRIGGER)
}

/**
 * Defines a Postgres trigger (`CREATE TRIGGER`, PostgreSQL 18).
 * `name` is not schema-qualified: the trigger lives in the schema of its relation.
 */
function pgTrigger<TTable extends PgTable, const TEvent extends TriggerEvent>(
  name: string,
  options: TriggerOptions<TTable, TEvent>,
): PgTriggerDefinition<TTable, TEvent> {
  validatePgTrigger(name, options)

  return Object.freeze({ ...frozenCopy(options), name, [PG_TRIGGER]: true as const })
}

export { isPgTriggerDefinition, pgTrigger }
export type { ConstraintOptions, PgTriggerDefinition, RowEvent, TransitionTables, TriggerEvent, TriggerOptions, WhenRows }
