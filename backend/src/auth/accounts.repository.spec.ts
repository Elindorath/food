import { getTableName } from 'drizzle-orm'
import { describe, expect } from 'vitest'

import { column, it } from '../testing/schema-fixture.ts'

import { AccountsRepository, OWNED_TABLES } from './accounts.repository.ts'

// The identity is deleted apart; a challenge expires after 5 minutes; the ratings stay in the averages.
const OTHER_TABLES = new Set(['passkey_challenge', 'recipe_rating', 'user_identity'])

describe(AccountsRepository, () => {
  it('should delete the rows of every table that belongs to a user', ({ tables }) => {
    const expected = tables.filter((table) => {
      return column(table, 'user_id') !== undefined && !OTHER_TABLES.has(table.name)
    }).map(({ name }) => {
      return name
    })

    expect(new Set(OWNED_TABLES.map((table) => {
      return getTableName(table)
    }))).toStrictEqual(new Set(expected))
  })
})
