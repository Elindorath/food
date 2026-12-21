import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { isPgFunctionDefinition, pgFunction } from './pg-function.ts'

import type { FunctionOptions } from './pg-function.ts'

const plpgsql = { body: 'BEGIN RETURN NEW; END;', language: 'plpgsql', returns: 'trigger' } as const

describe(pgFunction, () => {
  it('should return the options with the name, as a definition', () => {
    const definition = pgFunction('set_updated_at', { ...plpgsql, cost: 10, volatility: 'stable' })

    expect(Object.fromEntries(Object.entries(definition))).toStrictEqual({
      name: 'set_updated_at',
      ...plpgsql,
      cost: 10,
      volatility: 'stable',
    })

    const exported: unknown = definition

    expect(isPgFunctionDefinition(exported)).toBe(true)
  })

  it('should copy its arguments and settings', () => {
    const functionArguments = [{ name: 'amount', default: '0', type: 'numeric' }]
    const set = { search_path: ['public', 'pg_temp'] }
    const definition = pgFunction('total', { arguments: functionArguments, body: 'SELECT $1', language: 'sql', returns: 'numeric', set })

    functionArguments.push({ name: 'rate', default: '1', type: 'numeric' })
    set.search_path.push('app')

    expect(definition.arguments).toStrictEqual([{ name: 'amount', default: '0', type: 'numeric' }])
    expect(definition.set).toStrictEqual({ search_path: ['public', 'pg_temp'] })
  })

  it('should freeze the definition, its arguments and its settings', () => {
    const definition = pgFunction('total', {
      arguments: [{ name: 'amount', default: '0', type: 'numeric' }],
      body: 'SELECT $1',
      language: 'sql',
      returns: 'numeric',
      set: { search_path: ['public', 'pg_temp'] },
    })

    expect(Object.isFrozen(definition)).toBe(true)
    expect(Object.isFrozen(definition.arguments)).toBe(true)
    expect(Object.isFrozen(definition.arguments?.[0])).toBe(true)
    expect(Object.isFrozen(definition.set?.search_path)).toBe(true)
  })

  it('should keep sql templates and support definitions as they are', () => {
    const expression = sql`a + b`
    const support = pgFunction('add_support', { arguments: [{ type: 'internal' }], body: { file: '$libdir/add' }, language: 'c', returns: 'internal' })
    const definition = pgFunction('add', {
      arguments: [{ name: 'a', type: 'integer' }, { name: 'b', type: 'integer' }],
      body: { return: expression },
      returns: 'integer',
      support,
    })

    expect(definition.body).toStrictEqual({ return: expression })
    expect((typeof definition.body === 'object' && 'return' in definition.body) ? definition.body.return : undefined).toBe(expression)
    expect(definition.support).toBe(support)
    expect(isPgFunctionDefinition(definition.support)).toBe(true)
  })

  it.for<[string, FunctionOptions]>([
    ['OUT arguments without returns', { arguments: [{ type: 'int' }, { name: 'doubled', mode: 'out', type: 'int' }], body: 'SELECT $1 * 2', language: 'sql' }],
    ['an INOUT argument without returns', { arguments: [{ name: 'value', mode: 'inout', type: 'int' }], body: 'SELECT $1', language: 'sql' }],
    ['returns setOf with rows', { body: 'SELECT 1', language: 'sql', returns: { setOf: 'int' }, rows: 10 }],
    ['returns table with rows', { body: { beginAtomic: ['SELECT 1', sql`SELECT 2`] }, returns: { table: [{ name: 'id', type: 'int' }] }, rows: 2 }],
    ['a VARIADIC argument followed by OUT ones', { arguments: [{ default: "'{}'", mode: 'variadic', type: 'numeric[]' }, { mode: 'out', type: 'numeric' }], body: 'BEGIN END;', language: 'plpgsql' }],
    // @ts-expect-error: TS2322 because the types name the language in lower case, while PostgreSQL ignores its case
    ['a sql body with language SQL', { body: { return: '1' }, language: 'SQL', returns: 'int' }],
    // @ts-expect-error: TS2322 because the types name the language in lower case, while PostgreSQL ignores its case
    ['an object file for language C', { body: { file: '$libdir/ext', symbol: 'ext_fn' }, language: 'C', returns: 'void' }],
    ['an object file as the definition', { body: '$libdir/ext', language: 'c', returns: 'void' }],
    [
      'every attribute',
      {
        body: 'BEGIN RETURN 1; END;',
        cost: 0.5,
        execute: ['app', 'reporting'],
        language: 'plpgsql',
        leakproof: true,
        orReplace: true,
        parallel: 'safe',
        returns: 'int',
        schema: 'app',
        security: 'definer',
        set: { enable_seqscan: false, search_path: ['app', 'pg_temp'], statement_timeout: 0, timezone: { fromCurrent: true }, work_mem: '64MB' },
        strict: true,
        support: { name: 'int_support', schema: 'app' },
        transforms: ['hstore'],
        volatility: 'immutable',
        window: false,
      },
    ],
    ['no role allowed to execute', { body: 'BEGIN RETURN NULL; END;', execute: [], language: 'plpgsql', returns: 'trigger' }],
  ])('should accept %s', ([, options]) => {
    expect(() => {
      return pgFunction('f', options)
    }).not.toThrow()
  })

  it.for<[string, string, unknown, string]>([
    ['an empty name', '', { ...plpgsql }, 'pgFunction name must be a non-empty string'],
    ['a name over 63 bytes', 'é'.repeat(32), { ...plpgsql }, 'pgFunction name must be at most 63 bytes'],
    ['missing options', 'f', undefined, "pgFunction('f') options must be an object"],
    ['an empty schema', 'f', { ...plpgsql, schema: '' }, "pgFunction('f') schema must be a non-empty string"],
    ['arguments that are not an array', 'f', { ...plpgsql, arguments: { type: 'int' } }, "pgFunction('f') arguments must be an array"],
    ['an unknown argument mode', 'f', { ...plpgsql, arguments: [{ mode: 'output', type: 'int' }] }, "pgFunction('f') arguments[0] mode must be one of in, inout, out, variadic"],
    ['an argument without a type', 'f', { ...plpgsql, arguments: [{ name: 'a' }] }, "pgFunction('f') arguments[0] type must be a non-empty string"],
    ['an OUT argument with a default', 'f', { arguments: [{ default: '1', mode: 'out', type: 'int' }], body: 'SELECT 1', language: 'sql' }, "pgFunction('f') arguments[0] cannot have a default"],
    ['an input argument after a VARIADIC one', 'f', { ...plpgsql, arguments: [{ mode: 'variadic', type: 'int[]' }, { type: 'int' }] }, "pgFunction('f') arguments[1] cannot follow a VARIADIC argument"],
    ['two VARIADIC arguments', 'f', { ...plpgsql, arguments: [{ mode: 'variadic', type: 'int[]' }, { mode: 'variadic', type: 'int[]' }] }, "pgFunction('f') arguments[1] cannot follow a VARIADIC argument"],
    ['an input argument without a default after one with', 'f', { ...plpgsql, arguments: [{ default: '0', type: 'int' }, { type: 'int' }] }, "pgFunction('f') arguments[1] needs a default"],
    ['a default that is not SQL', 'f', { ...plpgsql, arguments: [{ default: 0, type: 'int' }] }, "pgFunction('f') arguments[0] default must be a string or a sql`` template"],
    ['no returns nor OUT argument', 'f', { body: 'SELECT 1', language: 'sql' }, "pgFunction('f') returns is required without OUT or INOUT arguments"],
    ['an unknown returns shape', 'f', { body: 'SELECT 1', language: 'sql', returns: { type: 'int' } }, "pgFunction('f') returns must be a type, { setOf } or { table }"],
    ['returns table with an OUT argument', 'f', { arguments: [{ mode: 'out', type: 'int' }], body: 'SELECT 1', language: 'sql', returns: { table: [{ name: 'a', type: 'int' }] } }, "pgFunction('f') returns.table cannot be used with OUT or INOUT arguments"],
    ['returns table without columns', 'f', { body: 'SELECT 1', language: 'sql', returns: { table: [] } }, "pgFunction('f') returns.table must list at least one column"],
    ['rows for a single value', 'f', { body: 'SELECT 1', language: 'sql', returns: 'int', rows: 10 }, "pgFunction('f') rows only applies to a set-returning function"],
    ['rows that are not positive', 'f', { body: 'SELECT 1', language: 'sql', returns: { setOf: 'int' }, rows: 0 }, "pgFunction('f') rows must be a positive number"],
    ['no language for a definition', 'f', { body: 'SELECT 1', returns: 'int' }, "pgFunction('f') language must be a non-empty string"],
    ['a sql body for another language', 'f', { body: { return: '1' }, language: 'plpgsql', returns: 'int' }, "pgFunction('f') body as { return } or { beginAtomic } needs language sql"],
    ['a BEGIN ATOMIC body that is not a list', 'f', { body: { beginAtomic: 'SELECT 1' }, returns: 'int' }, "pgFunction('f') body.beginAtomic must be an array"],
    ['an object file for another language', 'f', { body: { file: 'ext' }, language: 'plpgsql', returns: 'int' }, "pgFunction('f') body as { file, symbol? } needs language c"],
    ['an object file without a file', 'f', { body: { file: '' }, language: 'c', returns: 'int' }, "pgFunction('f') body.file must be a non-empty string"],
    ['a body that is not a definition', 'f', { body: 1, language: 'sql', returns: 'int' }, "pgFunction('f') body must be a string, a sql`` template"],
    ['an unknown volatility', 'f', { ...plpgsql, volatility: 'constant' }, "pgFunction('f') volatility must be one of immutable, stable, volatile"],
    ['an unknown security', 'f', { ...plpgsql, security: 'owner' }, "pgFunction('f') security must be one of definer, invoker"],
    ['an unknown parallel mode', 'f', { ...plpgsql, parallel: 'yes' }, "pgFunction('f') parallel must be one of restricted, safe, unsafe"],
    ['a flag that is not a boolean', 'f', { ...plpgsql, strict: 'yes' }, "pgFunction('f') strict must be a boolean"],
    ['a cost that is not a number', 'f', { ...plpgsql, cost: Number.NaN }, "pgFunction('f') cost must be a positive number"],
    ['no transform', 'f', { ...plpgsql, transforms: [] }, "pgFunction('f') transforms must list at least one type"],
    ['an empty setting list', 'f', { ...plpgsql, set: { search_path: [] } }, "pgFunction('f') set.search_path must be a value, a list of values or { fromCurrent: true }"],
    ['a setting without a value', 'f', { ...plpgsql, set: { work_mem: { fromCurrent: false } } }, "pgFunction('f') set.work_mem must be a value"],
    ['a support function with a body', 'f', { ...plpgsql, support: { name: 's', body: '' } }, "pgFunction('f') support must be a pgFunction definition or a { name, schema? } reference"],
    ['a support reference without a name', 'f', { ...plpgsql, support: { schema: 'app' } }, "pgFunction('f') support name must be a non-empty string"],
    ['execute that is not a list', 'f', { ...plpgsql, execute: 'app' }, "pgFunction('f') execute must list role names"],
    ['an empty role name', 'f', { ...plpgsql, execute: [''] }, "pgFunction('f') execute[0] must be a non-empty string"],
    ['PUBLIC as a role', 'f', { ...plpgsql, execute: ['app', 'PUBLIC'] }, "pgFunction('f') execute[1] cannot be public"],
    ['a role listed twice', 'f', { ...plpgsql, execute: ['app', 'app'] }, "pgFunction('f') execute lists a role twice: app, app"],
  ])('should reject %s', ([, name, options, message]) => {
    expect(() => {
      // @ts-expect-error: TS2345 because the options of the cases are `unknown`, so that the invalid ones can be passed
      return pgFunction(name, options)
    }).toThrow(message)
  })

  describe(isPgFunctionDefinition, () => {
    it('should only recognize pgFunction definitions', () => {
      const exported: unknown = pgFunction('f', plpgsql)

      expect(isPgFunctionDefinition(exported)).toBe(true)
      expect(isPgFunctionDefinition({ name: 'f' })).toBe(false)
      expect(isPgFunctionDefinition(null)).toBe(false)
    })
  })
})
