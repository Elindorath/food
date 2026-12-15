import { getTableConfig, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgComponentTable } from './component.ts'

const recipe = pgTable('recipe', { id: buildIdentity() })

const recipeStep = pgComponentTable(
  'recipe_step',
  { recipeId: uuid('recipe_id').notNull(), position: integer('position').notNull(), text: text('text').notNull() },
  { key: (table) => {
    return { key: table.position, root: table.recipeId, rootReference: recipe.id }
  } },
)

const recipeNote = pgComponentTable(
  'recipe_note',
  { recipeId: uuid('recipe_id').notNull(), text: text('text').notNull() },
  { key: (table) => {
    return { root: table.recipeId, rootReference: recipe.id }
  } },
)

function primaryKey(table: typeof recipeNote | typeof recipeStep) {
  return getTableConfig(table).primaryKeys.map((key) => {
    return [key.getName(), key.columns.map((column) => {
      return column.name
    })]
  })
}

describe(pgComponentTable, () => {
  it('should key a component by its root and its own key', () => {
    expect(primaryKey(recipeStep)).toStrictEqual([['pk_recipe_step', ['recipe_id', 'position']]])
  })

  it('should key a component of cardinality 1 by its root alone', () => {
    expect(primaryKey(recipeNote)).toStrictEqual([['pk_recipe_note', ['recipe_id']]])
  })

  it('should delete the component with its root', () => {
    expect(
      getTableConfig(recipeNote).foreignKeys.map((foreignKey) => {
        return [foreignKey.getName(), foreignKey.onDelete]
      }),
    ).toStrictEqual([['fk_recipe_note_recipe_id', 'cascade']])
  })
})
