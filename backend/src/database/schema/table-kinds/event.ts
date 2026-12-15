import { integer, unique } from 'drizzle-orm/pg-core'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'

import { buildIdentity } from '../column-helpers/build-identity.ts'
import { buildTimestamp } from '../column-helpers/build-timestamp.ts'

import { checkConstraint } from './check-constraint.ts'
import { createdAtColumn, traceIdColumn } from './common-columns.ts'
import { checkName, primaryKeyConstraint, uniqueName } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { referenceConstraint, tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { Columns, ConfigColumns, Reference, TableOptions } from './table-options.ts'

type EventColumns<TColumns extends Columns, TOccurredAt extends boolean, TSequence extends boolean> = ReturnType<
  typeof eventColumns
>
& TColumns
& (TOccurredAt extends true ? ReturnType<typeof occurredAtColumn> : unknown)
& (TSequence extends true ? ReturnType<typeof sequenceColumn> : unknown)

type EventTableOptions<
  TName extends string,
  TColumns extends Columns,
  TOccurredAt extends boolean,
  TSequence extends boolean
> = TableOptions<TName, TColumns> & (TSequence extends true ? { subject: (table: ConfigColumns<TName, TColumns>) => Reference<TName, TColumns>; } : { subject?: never; }) & {
  // The fact happened before it was recorded.
  occurredAt: TOccurredAt;

  /*
   * The events are the transitions of `subject`, numbered from 1. `unique (subject, sequence)` rejects the second of
   * two transitions computed from the same state.
   */
  sequence: TSequence;
}

function eventColumns() {
  return {
    id: buildIdentity(),
    ...traceIdColumn(),
    ...createdAtColumn(),
  }
}

// Whether the columns include `sequenceColumn()`, added when `options.sequence` is.
function hasSequence<TName extends string>(self: object): self is ConfigColumns<TName, ReturnType<typeof sequenceColumn>> {
  return 'sequence' in self
}

function occurredAtColumn() {
  return { occurredAt: buildTimestamp('occurred_at').notNull() }
}

/*
 * Insert only: the runtime role has neither `update` nor `delete` on it (`privileges.ts`).
 * `export const loginTable = pgEventTable('login', { … }, { … })`
 */
function pgEventTable<
  TName extends string,
  TColumns extends Columns,
  TOccurredAt extends boolean,
  TSequence extends boolean
>(
  name: TName,
  columns: TColumns,
  options: EventTableOptions<TName, EventColumns<TColumns, TOccurredAt, TSequence>, TOccurredAt, TSequence>,
) {
  // TypeScript cannot type the conditional spread.
  const allColumns = {
    ...eventColumns(),
    ...(options.occurredAt && occurredAtColumn()),
    ...(options.sequence && sequenceColumn()),
    ...columns,
  } as EventColumns<TColumns, TOccurredAt, TSequence>

  return withTableKind(
    typedPgTable(name, allColumns, (self) => {
      const subject = options.subject?.(self)
      const sequence = hasSequence<TName>(self) ? self.sequence : undefined

      return [
        primaryKeyConstraint([self.id]),
        // The unique constraint also indexes the subject's foreign key.
        ...((subject === undefined || sequence === undefined)
          ? []
          : [
              referenceConstraint(subject),
              unique(uniqueName(subject.column, sequence)).on(subject.column, sequence),
              checkConstraint(checkName(sequence), gt(sequence, 0)),
            ]),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'event',
    { comment: options.comment, privileges: options.privileges },
  )
}

function sequenceColumn() {
  return { sequence: integer('sequence').notNull() }
}

export {
  eventColumns,
  pgEventTable,
}
export type {
  EventColumns,
  EventTableOptions,
}
