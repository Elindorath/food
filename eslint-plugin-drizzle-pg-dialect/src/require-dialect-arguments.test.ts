import { PRELUDE } from './prelude.ts'
import { requireDialectArguments } from './require-dialect-arguments.ts'
import { runRule } from './run-rule.ts'

const CONDITION = "import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'\n"

const queryCondition = { method: 'where', module: 'query-condition/query-condition' }

runRule('require-dialect-arguments', requireDialectArguments, {
  invalid: [
    {
      code: `${PRELUDE}export const q = db.select().from(recipe).where(sql\`true\`)`,
      errors: [{ messageId: 'queryCondition', data: queryCondition }],
    },
    {
      code: `${PRELUDE}const queryCondition = (condition: unknown) => condition\nexport const q = db.select().from(recipe).where(queryCondition(sql\`true\`))`,
      errors: [{ messageId: 'queryCondition', data: queryCondition }],
    },
    {
      code: `${PRELUDE}export const q = db.select().from(recipe).innerJoin(recipe, sql\`true\`)`,
      errors: [{ messageId: 'queryCondition', data: { method: 'innerJoin', module: 'query-condition/query-condition' } }],
    },
    {
      code: `${PRELUDE}export const q = db.$count(recipe, sql\`true\`)`,
      errors: [{ messageId: 'queryCondition', data: { method: '$count', module: 'query-condition/query-condition' } }],
    },
    {
      code: `${PRELUDE}const query = db.select().from(recipe).$dynamic()\nexport const q = query.orderBy(recipe.id)`,
      errors: [{ messageId: 'sortKeys', data: { method: 'orderBy', module: 'asc-desc/asc-desc' } }],
    },
    {
      code: `${PRELUDE}export const q = db.select().from(recipe).groupBy(recipe.id)`,
      errors: [{ messageId: 'groupKeys', data: { method: 'groupBy', module: 'group-keys/group-keys' } }],
    },
    {
      code: `${PRELUDE}export const q = db.update(recipe).set({ name: 'a' })`,
      errors: [{ messageId: 'updateSet', data: { method: 'set', module: 'row-values/row-values' } }],
    },
    {
      code: `${PRELUDE}export const q = db.insert(recipe).values({ id: 1 }).onConflictDoNothing({ target: recipe.id })`,
      errors: [
        { messageId: 'insertValues', data: { method: 'values', module: 'row-values/row-values' } },
        { messageId: 'conflictDoNothing', data: { method: 'onConflictDoNothing', module: 'row-values/row-values' } },
      ],
    },
  ],
  valid: [
    `${PRELUDE}${CONDITION}export const q = db.select().from(recipe).where(queryCondition(sql\`true\`))`,
    `${PRELUDE}import { queryCondition as condition } from 'drizzle-pg-dialect/query-condition/query-condition'\nexport const q = db.select().from(recipe).where(condition(sql\`true\`))`,
    `${PRELUDE}import * as conditions from 'drizzle-pg-dialect/query-condition/query-condition'\nexport const q = db.select().from(recipe).where(conditions.queryCondition(sql\`true\`))`,
    `${PRELUDE}export const q = db.select().from(recipe).where()`,
    `${PRELUDE}import { sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'\nexport const q = db.select().from(recipe).orderBy(sortKeys(recipe.id))`,
    `${PRELUDE}import { updateSet } from 'drizzle-pg-dialect/row-values/row-values'\n${CONDITION}export const q = db.update(recipe).set(updateSet(recipe, { name: 'a' })).where(queryCondition(sql\`true\`))`,
    `${PRELUDE}export const i = index('recipe_name').on(recipe.name).where(sql\`true\`)`,
    // Methods of the same names on other objects.
    `${PRELUDE}declare const builder: { where(value: number): void; set(value: number): void }\nbuilder.where(1)\nbuilder.set(2)`,
    `${PRELUDE}export const map = new Map<string, number>().set('a', 1)`,
  ],
})
