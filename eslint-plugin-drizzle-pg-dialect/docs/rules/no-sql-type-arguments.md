# Disallow the type arguments of the `sql` tag of drizzle-orm, which type a result without decoding it (`drizzle-pg-dialect/no-sql-type-arguments`)

## Rule details

An `sql<T>` annotation types the result without decoding it: the driver returns raw values. The helpers of drizzle-pg-dialect decode their results, and `.mapWith()` gives an expression its decoder.

The rule needs type information: `languageOptions.parserOptions.projectService` of typescript-eslint.

Examples of **incorrect** code:

```ts title="Incorrect"
import { sql } from 'drizzle-orm'

export const one = sql<number>`1`
```

Examples of **correct** code:

```ts title="Correct"
import { sql } from 'drizzle-orm'

export const one = sql`1`
```
