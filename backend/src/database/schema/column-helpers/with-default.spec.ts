import { is, SQL, sql } from 'drizzle-orm'
import { getTableConfig, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { instant, plainTime } from 'drizzle-pg-dialect/columns/temporal-columns'
import { now } from 'drizzle-pg-dialect/now/now'
import { render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it } from 'vitest'

import { withDefault } from './with-default.ts'

describe(withDefault, () => {
  const settings = pgTable('settings', {
    createdAt: withDefault(instant('created_at').notNull(), now()),
    reminderTime: withDefault(plainTime('reminder_time').notNull(), Temporal.PlainTime.from('17:00')),
    tags: withDefault(text('tags').array().notNull(), []),
    names: withDefault(text('names').array().notNull(), ['a', "summer's"]),
    leadDays: withDefault(integer('lead_days').notNull(), 3),
    label: withDefault(text('label'), sql`nullif(current_setting('app.label', true), '')`),
  })

  it.for([
    { column: 'created_at', defaultValue: 'now()' },
    { column: 'reminder_time', defaultValue: `'17:00:00'` },
    { column: 'tags', defaultValue: `'{}'` },
    { column: 'names', defaultValue: `'{"a","summer''s"}'` },
    { column: 'lead_days', defaultValue: '3' },
    { column: 'label', defaultValue: `nullif(current_setting('app.label', true), '')` },
  ])('should write the default of $column without parameters', ({ column, defaultValue }) => {
    const value: unknown = getTableConfig(settings).columns.find((candidate) => {
      return candidate.name === column
    })?.default

    expect(is(value, SQL) ? render(value) : value).toStrictEqual({ parameters: [], text: defaultValue })
  })

  it('should type the column as having a default', () => {
    const inserted: typeof settings.$inferInsert = {}

    expect(inserted).toStrictEqual({})
  })

  it('should only accept a default of the type of the column', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        // @ts-expect-error: TS2345 because a string isn't a number
        return withDefault(integer('lead_days'), '3')
      },
      () => {
        // @ts-expect-error: TS2345 because an instant isn't a UUID
        return withDefault(uuid('id'), now())
      },
      () => {
        // @ts-expect-error: TS2345 because a string isn't a time
        return withDefault(plainTime('reminder_time'), '17:00')
      },
      () => {
        // @ts-expect-error: TS2345 because numbers aren't text
        return withDefault(text('tags').array(), [1])
      },
    ]

    expect(invalidCalls).toHaveLength(4)
  })
})
