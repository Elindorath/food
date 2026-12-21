# Require a search_path and the roles that may execute it on a security definer pgFunction (`drizzle-pg-extended/secure-security-definer`)

## Rule details

A function with `security: 'definer'` runs with the privileges of its owner. Without a search_path of its own, a caller can put objects of its own before those the function names, and have them run with those privileges. Without `execute`, PUBLIC keeps EXECUTE on the function.

The rule reports a pgFunction of drizzle-pg-extended with `security: 'definer'` that sets no `search_path` or lists no `execute`. When a spread or a variable may give them, it reports nothing.

Examples of **incorrect** code:

```ts title="Incorrect"
export const touch = pgFunction('touch', { returns: 'trigger', language: 'plpgsql', body, security: 'definer' })
```

Examples of **correct** code:

```ts title="Correct"
export const touch = pgFunction('touch', {
  returns: 'trigger',
  language: 'plpgsql',
  body,
  security: 'definer',
  set: { search_path: ['public', 'pg_temp'] },
  execute: ['app'],
})
```

## When not to use it

Disable the rule with a description saying why the function is safe to run with the privileges of its owner.
