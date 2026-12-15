import { getTableConfig, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { checkName, indexName, objectName, primaryKeyConstraint } from './object-names.ts'

const recipe = pgTable('recipe', { id: buildIdentity(), userId: uuid('user_id'), title: text('title') }, (table) => {
  return [
    primaryKeyConstraint([table.id]),
  ]
})

describe('object names', () => {
  it('should prefix the table and its columns', () => {
    expect(indexName(recipe.userId, recipe.title)).toBe('ix_recipe_user_id_title')
    expect(checkName(recipe.title)).toBe('ck_recipe_title')
    expect(objectName('ix', recipe, 'title', 'trgm')).toBe('ix_recipe_title_trgm')
  })

  it('should name the primary key after the table alone', () => {
    expect(getTableConfig(recipe).primaryKeys.map((key) => {
      return key.getName()
    })).toStrictEqual(['pk_recipe'])
  })

  it('should reject a name Postgres would truncate', () => {
    expect(() => {
      return objectName('ix', recipe, 'a'.repeat(53))
    }).not.toThrow()
    expect(() => {
      return objectName('ix', recipe, 'a'.repeat(54))
    }).toThrow(`ix_recipe_${'a'.repeat(54)} is longer than 63 bytes`)
  })
})
