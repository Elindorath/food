import { getTableConfig, pgTable, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgLinkTable } from './link.ts'

const person = pgTable('person', { id: buildIdentity() })
const team = pgTable('team', { id: buildIdentity() })

const [teamMember] = pgLinkTable(
  'team_member',
  { teamId: uuid('team_id').notNull(), personId: uuid('person_id').notNull() },
  {
    modifiable: false,
    sides: (table) => {
      return [
        { column: table.teamId, onDelete: 'cascade', references: team.id },
        { column: table.personId, onDelete: 'cascade', references: person.id },
      ]
    },
  },
)

describe(pgLinkTable, () => {
  const config = getTableConfig(teamMember)

  it('should key the table by the first side, then the second', () => {
    expect(config.primaryKeys.map((key) => {
      return key.columns.map((column) => {
        return column.name
      })
    })).toStrictEqual([
      ['team_id', 'person_id'],
    ])
  })

  it('should index the second side, then the first', () => {
    expect(
      config.indexes.map((index) => {
        return [
          index.config.name,
          index.config.columns.map((column) => {
            return 'name' in column ? column.name : undefined
          }),
        ]
      }),
    ).toStrictEqual([['ix_team_member_person_id_team_id', ['person_id', 'team_id']]])
  })
})
