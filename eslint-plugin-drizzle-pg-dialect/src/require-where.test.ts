import { PRELUDE } from './prelude.ts'
import { requireWhere } from './require-where.ts'
import { runRule } from './run-rule.ts'

runRule('require-where', requireWhere, {
  invalid: [
    {
      code: `${PRELUDE}export const q = db.update(recipe).set({ name: 'a' })`,
      errors: [{ messageId: 'update' }],
    },
    {
      code: `${PRELUDE}export const q = db.delete(recipe).returning()`,
      errors: [{ messageId: 'delete' }],
    },
    {
      code: `${PRELUDE}export const q = db.transaction(async (trx) => trx.delete(recipe))`,
      errors: [{ messageId: 'delete' }],
    },
  ],
  valid: [
    `${PRELUDE}export const q = db.update(recipe).set({ name: 'a' }).where(sql\`true\`)`,
    `${PRELUDE}export const q = db.delete(recipe).where(sql\`true\`).returning()`,
    `${PRELUDE}export const q = db.transaction(async (trx) => trx.delete(recipe).where(sql\`true\`))`,
    `${PRELUDE}declare const repository: { delete(id: number): void }\nrepository.delete(1)`,
  ],
})
