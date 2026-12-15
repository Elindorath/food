import { integer, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgComponentTable } from './component.ts'
import { pgEntityTable } from './entity.ts'
import { pgExtensionTable } from './extension.ts'
import { pgLinkTable } from './link.ts'

const team = pgTable('team', { id: buildIdentity(), code: text('code').notNull(), rank: integer('rank').notNull() })

describe('foreign keys', () => {
  it('should only reference a column of the same type', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        return pgEntityTable(
          'player',
          { teamId: uuid('team_id').notNull() },
          {
            businessKey: null,
            versioned: false,
            // @ts-expect-error: TS2322 because a UUID references text
            foreignKeys: (table) => {
              return [{ columns: [table.teamId], onDelete: 'cascade', references: [team.code] }]
            },
          },
        )
      },
      () => {
        return pgEntityTable(
          'player',
          { teamId: uuid('team_id').notNull() },
          {
            businessKey: null,
            versioned: false,
            // @ts-expect-error: TS2322 because two columns reference one
            foreignKeys: (table) => {
              return [{ columns: [table.teamId, table.id], onDelete: 'cascade', references: [team.id] }]
            },
          },
        )
      },
      () => {
        return pgLinkTable(
          'team_member',
          { teamId: integer('team_id').notNull(), personId: uuid('person_id').notNull() },
          {
            modifiable: false,
            // @ts-expect-error: TS2719 because an integer references a UUID
            sides: (table) => {
              return [
                { column: table.teamId, onDelete: 'cascade', references: team.id },
                { column: table.personId, onDelete: 'cascade', references: team.id },
              ]
            },
          },
        )
      },
      () => {
        return pgComponentTable(
          'team_note',
          { teamId: text('team_id').notNull() },
          // @ts-expect-error: TS2322 because text references a UUID
          { key: (table) => {
            return { root: table.teamId, rootReference: team.id }
          } },
        )
      },
      () => {
        return pgComponentTable(
          'team_note',
          { teamId: uuid('team_id').notNull(), rank: text('rank') },
          {
          // @ts-expect-error: TS2322 because text references an integer
            foreignKeys: (table) => {
              return [{ columns: [table.rank], references: [team.rank] }]
            },
            key: (table) => {
              return { root: table.teamId, rootReference: team.id }
            },
          },
        )
      },
      () => {
        return pgExtensionTable(
          'team_settings',
          { teamId: text('team_id').notNull() },
          // @ts-expect-error: TS2322 because text references a UUID
          { parent: (table) => {
            return { column: table.teamId, references: team.id }
          } },
        )
      },
    ]

    expect(invalidCalls).toHaveLength(6)
  })
})
