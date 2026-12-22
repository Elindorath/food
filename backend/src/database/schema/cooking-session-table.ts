import { index, integer, uuid } from 'drizzle-orm/pg-core'
import { arrayPosition } from 'drizzle-pg-dialect/array-functions/array-functions'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { gte } from 'drizzle-pg-dialect/comparison/comparison'
import { ltAll } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { withDefault } from './column-helpers/with-default.ts'
import { mealPlanEntryTable } from './meal-plan-entry-table.ts'
import { recipeTable } from './recipe-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName, indexName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

// Started at `created_at`.
const [cookingSessionTable, cookingSessionTriggers] = pgEntityTable(
  'cooking_session',
  {
    recipeId: uuid('recipe_id').notNull(),
    userId: uuid('user_id').notNull(),
    mealPlanEntryId: uuid('meal_plan_entry_id'),
    servings: integer('servings').notNull(),
    // `version` of the recipe the checks below apply to: once the recipe is saved again, they are cleared.
    recipeVersion: integer('recipe_version').notNull(),
    // `ingredient.id` of each checked line: an ingredient appears once per recipe.
    checkedIngredientIds: withDefault(uuid('checked_ingredient_ids').array().notNull(), []),

    /*
     * `recipe_step.position` of each checked step. Exception to the taxonomy, which forbids storing the identity of a
     * component row elsewhere: a position designates a step only within `recipe_version`.
     */
    checkedStepPositions: withDefault(integer('checked_step_positions').array().notNull(), []),
    // Client time of the last change of the checks, which are sent together; the latest change wins. Null until the first.
    progressChangedAt: buildTimestamp('progress_changed_at'),
    // A finished or abandoned session takes no more writes.
    finishedAt: buildTimestamp('finished_at'),
    abandonedAt: buildTimestamp('abandoned_at'),
  },
  {
    businessKey: null,
    versioned: false,
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.servings), gte(table.servings, 1)),
        checkConstraint(checkName(table.checkedIngredientIds), isNull(arrayPosition(table.checkedIngredientIds, null))),
        // `0 < all(…)` is null for a null element, which a check accepts.
        checkConstraint(checkName(table.checkedStepPositions), coalesce(ltAll(0, table.checkedStepPositions), false)),
        index(indexName(table.userId, table.recipeId)).on(table.userId, table.recipeId),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.recipeId], onDelete: 'cascade', references: [recipeTable.id] },
        { columns: [table.userId], index: false, onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.mealPlanEntryId], onDelete: 'set null', references: [mealPlanEntryTable.id] },
      ]
    },
  },
)

export {
  cookingSessionTable,
  cookingSessionTriggers,
}
