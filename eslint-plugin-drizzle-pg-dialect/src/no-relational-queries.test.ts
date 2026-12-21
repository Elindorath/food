import { noRelationalQueries } from './no-relational-queries.ts'
import { PRELUDE } from './prelude.ts'
import { runRule } from './run-rule.ts'

runRule('no-relational-queries', noRelationalQueries, {
  invalid: [
    { code: `${PRELUDE}export const q = db.query.recipe.findMany()`, errors: [{ messageId: 'relationalQuery' }] },
    { code: `${PRELUDE}export const q = db.query.recipe.findFirst()`, errors: [{ messageId: 'relationalQuery' }] },
  ],
  valid: [
    `${PRELUDE}export const q = db.select().from(recipe)`,
    `${PRELUDE}declare const repository: { findMany(): void }\nrepository.findMany()`,
  ],
})
