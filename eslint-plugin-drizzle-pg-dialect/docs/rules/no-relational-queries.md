# Disallow Drizzle's relational queries, which read numbers of relations through `JSON.parse` (`drizzle-pg-dialect/no-relational-queries`)

## Rule details

Drizzle's relational queries, `db.query.<table>.findMany()` and `findFirst()`, read nested relations with `JSON.parse`: a `numeric` or `bigint` of a relation loses the digits a `number` can't hold. `scalarSubquery` with `jsonAgg` reads them exactly.

The rule needs type information: `languageOptions.parserOptions.projectService` of typescript-eslint.

Examples of **incorrect** code:

```ts title="Incorrect"
export const recipes = db.query.recipe.findMany()
export const recipe = db.query.recipe.findFirst()
```

Examples of **correct** code:

```ts title="Correct"
export const recipes = db.select().from(recipe)
```

## When not to use it

Disable the rule with a description saying why the relations a query reads are exact.
