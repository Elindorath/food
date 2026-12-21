import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { pgFunction } from './pg-function.ts'
import {
  createFunctionSql,
  dropFunctionSql,
  grantExecuteSql,
  replaceableSignature,
  replaceFunctionSql,
  revokeExecuteSql,
  revokePublicExecuteSql,
} from './pg-function-sql.ts'

const sumAll = pgFunction('sum_all', {
  arguments: [
    { name: 'first', mode: 'in', type: 'integer' },
    { name: 'total', default: sql`${2}`, mode: 'inout', type: 'integer' },
    { name: 'rest', default: "'{}'", mode: 'variadic', type: 'integer[]' },
    { name: 'count', mode: 'out', type: 'integer' },
  ],
  body: 'BEGIN total := first; count := 0; END; -- $body$',
  cost: 0.5,
  language: 'plpgsql',
  leakproof: false,
  orReplace: true,
  parallel: 'safe',
  schema: 'app',
  security: 'definer',
  set: {
    enable_seqscan: false,
    search_path: ['app', 'pg_temp'],
    statement_timeout: 0,
    timezone: { fromCurrent: true },
    work_mem: '64MB',
  },
  strict: false,
  support: { name: 'sum_support', schema: 'app' },
  transforms: ['hstore', 'ltree'],
  volatility: 'immutable',
  window: false,
})

describe('pgFunctionSql', () => {
  describe(createFunctionSql, () => {
    it('should write a function with only the attributes it sets', () => {
      const definition = pgFunction('set_updated_at', {
        body: '\n  BEGIN NEW.updated_at := now(); RETURN NEW; END;\n',
        language: 'plpgsql',
        returns: 'trigger',
      })

      expect(createFunctionSql(definition)).toBe(
        [
          'CREATE FUNCTION "set_updated_at"()',
          'RETURNS trigger',
          'LANGUAGE plpgsql',
          'AS $body$',
          'BEGIN NEW.updated_at := now(); RETURN NEW; END;',
          '$body$;',
        ].join('\n'),
      )
    })

    it('should write every argument mode and attribute', () => {
      expect(createFunctionSql(sumAll)).toBe(
        [
          'CREATE OR REPLACE FUNCTION "app"."sum_all"(IN "first" integer, INOUT "total" integer DEFAULT 2, VARIADIC "rest" integer[] DEFAULT \'{}\', OUT "count" integer)',
          'LANGUAGE plpgsql',
          'TRANSFORM FOR TYPE hstore, FOR TYPE ltree',
          'IMMUTABLE',
          'NOT LEAKPROOF',
          'CALLED ON NULL INPUT',
          'SECURITY DEFINER',
          'PARALLEL SAFE',
          'COST 0.5',
          'SUPPORT "app"."sum_support"',
          'SET enable_seqscan TO false',
          "SET search_path TO 'app', 'pg_temp'",
          'SET statement_timeout TO 0',
          'SET timezone FROM CURRENT',
          "SET work_mem TO '64MB'",
          'AS $body_1$',
          'BEGIN total := first; count := 0; END; -- $body$',
          '$body_1$;',
        ].join('\n'),
      )
    })

    it('should write a set-returning function, and inline the values of a sql template body', () => {
      const definition = pgFunction('post_titles', {
        arguments: [{ name: 'prefix', type: 'text' }],
        body: sql`SELECT title FROM post WHERE title LIKE prefix || ${"'%"}`,
        language: 'sql',
        leakproof: true,
        returns: { setOf: 'text' },
        rows: 50,
        strict: true,
        volatility: 'stable',
      })

      expect(createFunctionSql(definition)).toBe(
        [
          'CREATE FUNCTION "post_titles"("prefix" text)',
          'RETURNS SETOF text',
          'LANGUAGE sql',
          'STABLE',
          'LEAKPROOF',
          'STRICT',
          'ROWS 50',
          'AS $body$',
          "SELECT title FROM post WHERE title LIKE prefix || '''%'",
          '$body$;',
        ].join('\n'),
      )
    })

    it('should write RETURNS TABLE with a BEGIN ATOMIC body', () => {
      const definition = pgFunction('pairs', {
        body: { beginAtomic: ["SELECT 1, 'a';", sql`SELECT ${2}, 'b'`] },
        returns: {
          table: [
            { name: 'id', type: 'integer' },
            { name: 'label', type: 'text' },
          ],
        },
      })

      expect(createFunctionSql(definition)).toBe(
        [
          'CREATE FUNCTION "pairs"()',
          'RETURNS TABLE ("id" integer, "label" text)',
          'BEGIN ATOMIC',
          "  SELECT 1, 'a';",
          "  SELECT 2, 'b';",
          'END;',
        ].join('\n'),
      )
    })

    it('should write a RETURN body', () => {
      const definition = pgFunction('add', {
        arguments: [
          { name: 'a', type: 'integer' },
          { name: 'b', type: 'integer' },
        ],
        body: { return: 'a + b' },
        language: 'sql',
        returns: 'integer',
      })

      expect(createFunctionSql(definition)).toBe(
        ['CREATE FUNCTION "add"("a" integer, "b" integer)', 'RETURNS integer', 'LANGUAGE sql', 'RETURN a + b;'].join('\n'),
      )
    })

    it('should write a C function from an object file', () => {
      const definition = pgFunction('ext_rank', {
        body: { file: '$libdir/ext', symbol: 'ext_rank' },
        language: 'c',
        returns: 'bigint',
        window: true,
      })

      expect(createFunctionSql(definition)).toBe(
        ['CREATE FUNCTION "ext_rank"()', 'RETURNS bigint', 'LANGUAGE c', 'WINDOW', "AS '$libdir/ext', 'ext_rank';"].join('\n'),
      )
    })

    it.for<[string, string, string]>([
      ['c', '$libdir/plpgsql', "AS '$libdir/plpgsql';"],
      ['INTERNAL', 'window_row_number', "AS 'window_row_number';"],
    ])('should write the definition of a %s function as a plain literal', ([language, body, clause]) => {
      const definition = pgFunction('f', { body, language, returns: 'void' })

      expect(createFunctionSql(definition)).toBe(['CREATE FUNCTION "f"()', 'RETURNS void', `LANGUAGE ${language}`, clause].join('\n'))
    })
  })

  describe(dropFunctionSql, () => {
    it('should identify the function by its input argument types', () => {
      expect(dropFunctionSql(sumAll)).toBe('DROP FUNCTION IF EXISTS "app"."sum_all"(integer, integer, integer[]);')
    })

    it('should write empty parentheses for a function without arguments', () => {
      const definition = pgFunction('f', { body: 'SELECT', language: 'sql', returns: 'void' })

      expect(dropFunctionSql(definition)).toBe('DROP FUNCTION IF EXISTS "f"();')
    })
  })

  describe('execute privileges', () => {
    it('should identify the function by its input argument types and quote the role', () => {
      expect(revokePublicExecuteSql(sumAll)).toBe(
        'REVOKE EXECUTE ON FUNCTION "app"."sum_all"(integer, integer, integer[]) FROM PUBLIC;',
      )
      expect(grantExecuteSql(sumAll, 'app runtime')).toBe(
        'GRANT EXECUTE ON FUNCTION "app"."sum_all"(integer, integer, integer[]) TO "app runtime";',
      )
      expect(revokeExecuteSql(sumAll, 'app runtime')).toBe(
        'REVOKE EXECUTE ON FUNCTION "app"."sum_all"(integer, integer, integer[]) FROM "app runtime";',
      )
    })
  })

  describe(replaceFunctionSql, () => {
    it('should write CREATE OR REPLACE whatever orReplace says', () => {
      const definition = pgFunction('f', { body: 'SELECT', language: 'sql', returns: 'void' })

      expect(replaceFunctionSql(definition)).toBe(createFunctionSql({ ...definition, orReplace: true }))
      expect(replaceFunctionSql(definition)).toMatch(/^CREATE OR REPLACE FUNCTION "f"\(\)/u)
    })
  })

  describe(replaceableSignature, () => {
    const options = {
      arguments: [{ name: 'a', default: '1', type: 'integer' }],
      body: { return: 'a' },
      language: 'sql',
      returns: 'integer',
    } as const
    const signature = replaceableSignature(pgFunction('f', options))

    it('should ignore what CREATE OR REPLACE can change', () => {
      const changed = pgFunction('f', {
        ...options,
        body: 'BEGIN RETURN a + 1; END;',
        cost: 10,
        language: 'plpgsql',
        set: { search_path: ['app'] },
        strict: true,
        volatility: 'immutable',
      })

      expect(replaceableSignature(changed)).toBe(signature)
    })

    it.for<[string, object]>([
      ['an argument name', { arguments: [{ name: 'b', default: '1', type: 'integer' }] }],
      ['a default', { arguments: [{ name: 'a', type: 'integer' }] }],
      ['an argument mode', { arguments: [{ name: 'a', default: '1', mode: 'inout', type: 'integer' }], returns: undefined }],
      ['the return type', { returns: 'bigint' }],
      ['a set-returning function', { returns: { setOf: 'integer' } }],
      ['a window function', { window: true }],
    ])('should change with %s', ([, change]) => {
      expect(replaceableSignature(pgFunction('f', { ...options, ...change }))).not.toBe(signature)
    })
  })
})
