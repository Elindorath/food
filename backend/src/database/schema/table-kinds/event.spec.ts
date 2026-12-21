import { is, SQL } from 'drizzle-orm'
import { getTableConfig, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { assert, describe, expect, expectTypeOf, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgEventTable } from './event.ts'

import type { EventTableOptions } from './event.ts'
import type { Columns } from './table-options.ts'

const payment = pgTable('payment', { id: buildIdentity() })

const paymentEvent = pgEventTable(
  'payment_event',
  { paymentId: uuid('payment_id').notNull(), type: text('type').notNull() },
  {
    occurredAt: true,
    sequence: true,
    subject: (table) => {
      return { column: table.paymentId, onDelete: 'restrict', references: payment.id }
    },
  },
)

const login = pgEventTable('login', { userId: uuid('user_id').notNull() }, { occurredAt: false, sequence: false })

describe(pgEventTable, () => {
  describe('with a sequence', () => {
    const config = getTableConfig(paymentEvent)

    it('should add the sequence column', () => {
      expectTypeOf<typeof paymentEvent.$inferSelect['sequence']>().toEqualTypeOf<number>()

      expect(config.columns.map((column) => {
        return [column.name, column.notNull]
      })).toContainEqual(['sequence', true])
    })

    it('should make the sequence unique per subject', () => {
      expect(config.uniqueConstraints.map((constraint) => {
        return constraint.columns.map((column) => {
          return column.name
        })
      })).toStrictEqual([
        ['payment_id', 'sequence'],
      ])
    })

    it('should number from 1', () => {
      expect(config.checks.map((constraint) => {
        return [constraint.name, render(constraint.value).text]
      })).toStrictEqual([
        ['ck_payment_event_sequence', '"payment_event"."sequence" > 0'],
      ])
    })

    it('should reference the subject', () => {
      expect(
        config.foreignKeys.map((foreignKey) => {
          const { columns, foreignColumns } = foreignKey.reference()

          return [columns[0]?.name, foreignColumns[0]?.name, foreignKey.onDelete]
        }),
      ).toStrictEqual([['payment_id', 'id', 'restrict']])
    })
  })

  it('should need a subject for a sequence', () => {
    // @ts-expect-error: TS2322 because `subject` is missing.
    const options: EventTableOptions<'orphan_event', Columns, false, true> = { occurredAt: false, sequence: true }

    expect(options).toBeDefined()
  })

  it('should add nothing without a sequence', () => {
    const config = getTableConfig(login)

    expect(config.columns.map((column) => {
      return column.name
    })).not.toContain('sequence')
    expect(config.uniqueConstraints).toStrictEqual([])
    expect(config.checks).toStrictEqual([])
  })

  it('should record the trace of the request, or null when it is unset or empty', () => {
    const traceId = getTableConfig(login).columns.find((column) => {
      return column.name === 'trace_id'
    })

    expect(traceId?.notNull).toBe(false)

    const defaultValue = traceId?.default

    assert(is(defaultValue, SQL))

    expect(render(defaultValue).text).toBe(`nullif(current_setting('app.trace_id', true), '')`)
  })
})
