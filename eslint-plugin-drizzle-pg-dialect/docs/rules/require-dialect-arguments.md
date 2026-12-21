# Require the helpers of the dialect for the conditions, sort and group keys and row values of Drizzle queries (`drizzle-pg-dialect/require-dialect-arguments`)

## Rule details

Drizzle's query builders accept any SQL where they expect a condition, keys or row values, whatever its type. The rule requires the argument to come from the matching helper of drizzle-pg-dialect.

| Method | Helper |
| --- | --- |
| `where()`, `having()`, joins, `$count()` | `queryCondition()` of `query-condition/query-condition` |
| `orderBy()` | `sortKeys()` of `asc-desc/asc-desc` |
| `groupBy()` | `groupKeys()` of `group-keys/group-keys` |
| `values()` | `insertValues()` of `row-values/row-values` |
| `set()` | `updateSet()` of `row-values/row-values` |
| `onConflictDoNothing()` | `conflictDoNothing()` of `row-values/row-values` |
| `onConflictDoUpdate()` | `conflictUpdate()` of `row-values/row-values` |

PostgreSQL sorts and groups by a parameter as by a constant, without error.

The rule only checks the methods of Drizzle's query builders and database, and leaves out the methods of indexes. It needs type information: `languageOptions.parserOptions.projectService` of typescript-eslint.

Examples of **incorrect** code:

```ts title="Incorrect"
export const recipes = db.select().from(recipe).where(sql`true`)
export const sorted = db.select().from(recipe).orderBy(recipe.id)
export const update = db.update(recipe).set({ name: 'a' })
```

Examples of **correct** code:

```ts title="Correct"
import { sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

export const recipes = db.select().from(recipe).where(queryCondition(sql`true`))
export const sorted = db.select().from(recipe).orderBy(sortKeys(recipe.id))
```
