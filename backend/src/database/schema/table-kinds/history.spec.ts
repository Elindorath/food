import { is, SQL } from 'drizzle-orm'
import { bigint, foreignKey, getTableConfig, integer, pgTable, primaryKey, serial, text, uuid } from 'drizzle-orm/pg-core'
import { Decimal, decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { instant } from 'drizzle-pg-dialect/columns/temporal-columns'
import { databaseReturning, render } from 'drizzle-pg-dialect/test-utilities'
import { createFunctionSql, isPgFunctionDefinition } from 'drizzle-pg-extended'
import { assert, describe, expect, expectTypeOf, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgHistoryTable, readHistoryCapture } from './history.ts'

import type { PgTable } from 'drizzle-orm/pg-core'
import type { PgTriggerDefinition } from 'drizzle-pg-extended'

const person = pgTable('person', {
  id: buildIdentity(),
  email: text('email').notNull(),
  nickname: text('nickname'),
})

const personAddress = pgTable(
  'person_address',
  {
    personId: uuid('person_id').notNull(),
    note: text('note'),
    position: integer('position').notNull(),
    street: text('street').notNull(),
  },
  (table) => {
    return [
      primaryKey({ columns: [table.personId, table.position] }),
      foreignKey({ columns: [table.personId], foreignColumns: [person.id] }).onDelete('cascade'),
    ]
  },
)

function functionSql(trigger: PgTriggerDefinition) {
  return createFunctionSql(triggerFunction(trigger))
}

function sourceIdType(source: PgTable & { id: Parameters<typeof pgHistoryTable>[0]['id']; }) {
  const [history] = pgHistoryTable(source)

  return getTableConfig(history)
    .columns.find((column) => {
      return column.name.endsWith('_id')
    })
    ?.getSQLType()
}

// The function a trigger of `pgHistoryTable` executes, which it defines.
function triggerFunction(trigger: PgTriggerDefinition) {
  assert(isPgFunctionDefinition(trigger.function))

  return trigger.function
}

describe(pgHistoryTable, () => {
  describe('source_id', () => {
    it.for([
      { name: 'uuid', source: person, type: 'uuid' },
      {
        name: 'bigint identity',
        source: pgTable('ledger', { id: bigint('id', { mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity() }),
        type: 'bigint',
      },
      { name: 'serial', source: pgTable('legacy', { id: serial('id').primaryKey() }), type: 'integer' },
    ])('should take the type of a $name key', ({ source, type }) => {
      expect(sourceIdType(source)).toBe(type)
    })
  })

  describe('operation', () => {
    it('should be one of the operations the trigger records', () => {
      const [history] = pgHistoryTable(person)

      expectTypeOf<typeof history.$inferSelect.operation>().toEqualTypeOf<'DELETE' | 'UPDATE'>()

      expect(getTableConfig(history).checks.map((constraint) => {
        return render(constraint.value)
      })).toStrictEqual([
        { parameters: [], text: `"person_history"."operation" = any('{"UPDATE","DELETE"}')` },
      ])
    })
  })

  describe('old_row data', () => {
    const account = pgTable('account', {
      id: buildIdentity(),
      openedAt: instant('opened_at').notNull(),
      secret: text('secret'),
    })
    const entry = pgTable(
      'entry',
      {
        accountId: uuid('account_id').notNull(),
        amount: decimal('amount').notNull(),
        note: text('note'),
        position: integer('position').notNull(),
      },
      (table) => {
        return [
          primaryKey({ columns: [table.accountId, table.position] }),
          foreignKey({ columns: [table.accountId], foreignColumns: [account.id] }).onDelete('cascade'),
        ]
      },
    )
    const [history] = pgHistoryTable(account, { components: [entry], excluded: [account.secret, entry.note] })

    it('should be the source row, with the rows of each component under its table name, without the excluded columns', () => {
      expectTypeOf<typeof history.$inferSelect.oldRow>().branded.toEqualTypeOf<{
        entry: Array<{ accountId: string; amount: InstanceType<typeof Decimal>; position: number; }>;
        id: string;
        openedAt: Temporal.Instant;
      }>()
    })

    it('should decode each value as its column does, under its key', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          '{"id": "a", "opened_at": "2026-01-01T10:00:00.123456+00:00", "entry": [{"account_id": "a", "position": 1, "amount": 0.10000000000000000001}]}',
        ],
      ])
        .select({ oldRow: history.oldRow })
        .from(history)

      expect(rows).toStrictEqual([
        {
          oldRow: {
            id: 'a',
            entry: [{ accountId: 'a', amount: new Decimal('0.10000000000000000001'), position: 1 }],
            openedAt: Temporal.Instant.from('2026-01-01T10:00:00.123456Z'),
          },
        },
      ])
    })

    it('should leave out the columns absent from the JSON, and the keys of no column', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['{"id": "a", "dropped": 1, "entry": []}']])
        .select({ oldRow: history.oldRow })
        .from(history)

      expect(rows).toStrictEqual([{ oldRow: { id: 'a', entry: [] } }])
    })
  })

  describe('author and trace', () => {
    it.for([
      { column: 'changed_by', setting: 'app.user_id' },
      { column: 'trace_id', setting: 'app.trace_id' },
    ])('should default $column to $setting, or null when it is unset or empty', ({ column, setting }) => {
      const [history] = pgHistoryTable(person)
      const defaultValue = getTableConfig(history).columns.find((candidate) => {
        return candidate.name === column
      })?.default

      assert(is(defaultValue, SQL))

      expect(render(defaultValue).text).toBe(`nullif(current_setting('${setting}', true), '')`)
    })
  })

  describe('old_row', () => {
    it('should copy the whole row by default', () => {
      const [, [trigger]] = pgHistoryTable(person)

      expect(functionSql(trigger)).toContain('VALUES (OLD."id", TG_OP, to_jsonb(OLD));')
    })

    it('should leave out the excluded columns', () => {
      const [, [trigger]] = pgHistoryTable(person, { excluded: [person.email, person.nickname] })

      expect(functionSql(trigger)).toContain(`(to_jsonb(OLD) - ARRAY['email', 'nickname']::text[])`)
    })

    it('should add the components of an aggregate, in key order, without their excluded columns', () => {
      const [, [trigger]] = pgHistoryTable(person, { components: [personAddress], excluded: [personAddress.note] })

      expect(functionSql(trigger)).toContain(
        `to_jsonb(OLD) || jsonb_build_object('person_address', COALESCE((SELECT jsonb_agg((to_jsonb(component) - ARRAY['note']::text[]) ORDER BY component."person_id", component."position") FROM "person_address" AS component WHERE component."person_id" = OLD."id"), '[]'::jsonb))`,
      )
    })

    it('should name its triggers after the operation they record, and its function after the source', () => {
      const [, [update, remove]] = pgHistoryTable(person)

      expect([update.name, remove.name, update.function.name]).toStrictEqual([
        'record_history_update',
        'record_history_delete',
        'person_record_history',
      ])
    })

    it('should record an update after it happens, when the row changed', () => {
      const [, [update]] = pgHistoryTable(person)

      expect([update.timing, update.events, update.when]).toStrictEqual(['after', ['update'], 'OLD.* IS DISTINCT FROM NEW.*'])
    })

    it('should record a delete before it happens, so a deleted root still has its components, and let it go on', () => {
      const [, [update, remove]] = pgHistoryTable(person, { components: [personAddress] })

      expect([remove.timing, remove.events]).toStrictEqual(['before', ['delete']])
      expect(remove.function).toBe(update.function)
      expect(functionSql(remove)).toContain('RETURN OLD;')
    })

    it('should write as the owner of the tables, with a pinned search path', () => {
      const [, [trigger]] = pgHistoryTable(person)

      expect(functionSql(trigger)).toMatch(/SECURITY DEFINER\nSET search_path TO 'public', 'pg_temp'/u)
    })

    it('should let no role but its owner execute it', () => {
      const [, [trigger]] = pgHistoryTable(person)

      expect(triggerFunction(trigger).execute).toStrictEqual([])
    })

    it('should reject a column outside the aggregate', () => {
      const other = pgTable('other', { id: buildIdentity(), secret: text('secret') })

      expect(() => {
        return pgHistoryTable(person, { excluded: [other.secret] })
      }).toThrow(
        'other.secret is neither in person nor in its components',
      )
    })

    it('should reject a component without a foreign key to the root', () => {
      const orphan = pgTable('orphan', { personId: uuid('person_id').notNull() })

      expect(() => {
        return pgHistoryTable(person, { components: [orphan] })
      }).toThrow('orphan has no foreign key to person.id')
    })
  })

  it('should expose what it captures', () => {
    const [history] = pgHistoryTable(person, { components: [personAddress] })

    expect(readHistoryCapture(history)).toStrictEqual({ components: ['person_address'], source: 'person' })
  })
})
