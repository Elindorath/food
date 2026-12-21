import { sql } from 'drizzle-orm'
import { pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { updatedAtColumn } from './common-columns.ts'
import { setUpdatedAtTrigger } from './set-updated-at-trigger.ts'

describe(setUpdatedAtTrigger, () => {
  it('should compare whole rows when the table has no generated column', () => {
    const person = pgTable('person', { id: buildIdentity(), name: text('name').notNull(), ...updatedAtColumn() })

    expect(setUpdatedAtTrigger(person).when).toBe('OLD.* IS DISTINCT FROM NEW.*')
  })

  it('should compare every other column when the table has a generated one', () => {
    const person = pgTable('person', {
      id: buildIdentity(),
      name: text('name').notNull(),
      upperName: text('upper_name').generatedAlwaysAs(sql`upper(name)`),
      ...updatedAtColumn(),
    })

    expect(setUpdatedAtTrigger(person).when).toBe(
      'OLD."id" IS DISTINCT FROM NEW."id" OR OLD."name" IS DISTINCT FROM NEW."name" OR OLD."updated_at" IS DISTINCT FROM NEW."updated_at"',
    )
  })
})
