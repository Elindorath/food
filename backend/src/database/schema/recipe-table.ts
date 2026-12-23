import { index, integer, text, uuid } from 'drizzle-orm/pg-core'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { duration } from 'drizzle-pg-dialect/columns/temporal-columns'
import { between, gte } from 'drizzle-pg-dialect/comparison/comparison'
import { textConcat } from 'drizzle-pg-dialect/concat/concat'
import { inlineValues } from 'drizzle-pg-dialect/inline-values/inline-values'
import { intervalLiteral } from 'drizzle-pg-dialect/interval/interval'
import { toTsvector } from 'drizzle-pg-dialect/to-tsvector/to-tsvector'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { withDefault } from './column-helpers/with-default.ts'
import { dishTypeTable } from './dish-type-table.ts'
import { photoTable } from './photo-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { indexExpression } from './table-kinds/index-expression.ts'
import { checkName, indexName, objectName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

import type { SQLWrapper } from 'drizzle-orm'

// Full-text search document of a recipe. The `ix_recipe_fulltext` index only serves searches on this exact expression.
function recipeSearchVector(columns: { description: SQLWrapper; title: SQLWrapper; }) {
  // Literal values, the same in the index and in the queries.
  return toTsvector('french', inlineValues(textConcat(coalesce(columns.title, ''), ' ', coalesce(columns.description, ''))))
}

const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5

const [recipeTable, recipeTriggers] = pgEntityTable(
  'recipe',
  {
    // Recipes are public; only their author may edit them.
    createdByUserId: uuid('created_by_user_id').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    photoId: uuid('photo_id'),
    servings: integer('servings').notNull().default(1),
    prepDuration: withDefault(duration('prep_duration').notNull(), intervalLiteral(new Temporal.Duration())),
    cookDuration: withDefault(duration('cook_duration').notNull(), intervalLiteral(new Temporal.Duration())),
    difficulty: integer('difficulty').notNull(),
    dishTypeCode: text('dish_type_code').notNull(),
    // Soft delete: meal plans keep referencing deleted recipes.
    deletedAt: buildTimestamp('deleted_at'),
  },
  {
    businessKey: null,
    // Root of `recipe_step`, `recipe_ingredient` and `recipe_cooking_method`.
    versioned: true,
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.difficulty), between(table.difficulty, MIN_DIFFICULTY, MAX_DIFFICULTY)),
        checkConstraint(checkName(table.servings), gte(table.servings, 1)),
        index(objectName('ix', table.id.table, 'title', 'trgm')).using('gin', table.title.op('gin_trgm_ops')),
        index(objectName('ix', table.id.table, 'description', 'trgm')).using('gin', table.description.op('gin_trgm_ops')),
        index(objectName('ix', table.id.table, 'fulltext')).using('gin', indexExpression(recipeSearchVector(table))),
        index(indexName(table.difficulty)).on(table.difficulty),
        index(indexName(table.prepDuration)).on(table.prepDuration),
        index(indexName(table.cookDuration)).on(table.cookDuration),
        index(objectName('ix', table.id.table, 'total_duration')).on(indexExpression(add(table.prepDuration, table.cookDuration))),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.createdByUserId], onDelete: 'restrict', references: [userTable.id] },
        { columns: [table.dishTypeCode], onDelete: 'restrict', references: [dishTypeTable.code] },
        { columns: [table.photoId], onDelete: 'set null', references: [photoTable.id] },
      ]
    },
  },
)

export {
  recipeSearchVector,
  recipeTable,
  recipeTriggers,
}
