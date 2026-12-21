# Require the pgExtension, pgFunction and pgTrigger definitions of a schema file to be exported where drizzle-pg-extended collects them (`drizzle-pg-extended/require-collected-definitions`)

## Rule details

drizzle-pg-extended collects the definitions from the exports of the schema files, and from the items of the arrays and plain objects they export. A definition it doesn't reach is left out of the migrations. The rule reports:

- a call whose definition is discarded;
- a variable that holds a pgExtension or pgTrigger definition, neither exported nor read;
- an export that holds a definition more than one array or object deep;
- a destructuring that leaves out an item holding a pgExtension or pgTrigger definition.

A pgFunction needs no export of its own when a collected pgTrigger executes it.

The rule needs type information: `languageOptions.parserOptions.projectService` of typescript-eslint.

Examples of **incorrect** code:

```ts title="Incorrect"
const extension = pgExtension('pg_trgm')
export const triggers = [[pgTrigger('set_now', options)]]
pgTrigger('touch', options)
```

Examples of **correct** code:

```ts title="Correct"
export const extension = pgExtension('pg_trgm')
export const triggers = [pgTrigger('set_now', options)]
```

## When not to use it

Disable the rule with a description saying how drizzle-pg-extended reaches the definition.
