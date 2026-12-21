# Require quoteIdentifier() and quoteLiteral() rather than quotes written around a value in SQL text (`drizzle-pg-extended/require-quoted-sql-identifiers`)

## Rule details

Double or single quotes written around a value in a template literal leave the quotes the value holds unescaped: such a quote ends the identifier or the literal early. `quoteIdentifier()` and `quoteLiteral()` of drizzle-pg-extended escape them.

The rule reports a value written between quotes in a template literal, except in a tagged template, such as drizzle's `sql`, and in the message of an error. Its suggestion calls the helper, and imports it when the file doesn't.

Examples of **incorrect** code:

```ts title="Incorrect"
export const text = `OLD."${name}" IS DISTINCT FROM NEW."${name}"`
export const query = `SELECT '${value}'`
```

Examples of **correct** code:

```ts title="Correct"
export const text = `OLD.${quoteIdentifier(name)} IS DISTINCT FROM NEW.${quoteIdentifier(name)}`
export const query = `SELECT ${quoteLiteral(value)}`
```

## When not to use it

Disable the rule with a description saying how the value escapes its quotes.
