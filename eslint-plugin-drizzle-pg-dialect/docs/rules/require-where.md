# Require `where()` on the updates and deletes of a Drizzle database or transaction (`drizzle-pg-dialect/require-where`)

## Rule details

`update()` and `delete()` without `where()` change every row of the table. The rule reports them on a Drizzle database or transaction.

The rule needs type information: `languageOptions.parserOptions.projectService` of typescript-eslint.

Examples of **incorrect** code:

```ts title="Incorrect"
export const update = db.update(recipe).set({ name: 'a' })
export const removal = db.transaction(async (trx) => trx.delete(recipe))
```

Examples of **correct** code:

```ts title="Correct"
export const update = db.update(recipe).set({ name: 'a' }).where(sql`true`)
export const removal = db.delete(recipe).where(sql`true`).returning()
```

## When not to use it

Disable the rule with a description saying why every row changes.
