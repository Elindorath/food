import { sql } from 'drizzle-orm'
import { customType, index, pgSchema, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { collectSqlObjects } from './collect.ts'
import { pgExtension } from './pg-extension.ts'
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
import { pgTrigger } from './pg-trigger.ts'
import { createTriggerSql, dropTriggerSql } from './pg-trigger-sql.ts'
import { withPrivileges } from './privileges.ts'
import { withoutOverlaps } from './without-overlaps.ts'

const touch = pgFunction('touch', {
  body: 'BEGIN RETURN NEW; END;',
  language: 'plpgsql',
  returns: 'trigger',
  schema: 'app',
})
const add = pgFunction('add', {
  arguments: [
    { name: 'a', type: 'integer' },
    { name: 'b', type: 'integer' },
    { name: 'sum', mode: 'out', type: 'integer' },
  ],
  body: { return: 'a + b' },
  language: 'sql',
})
const appRecipe = pgSchema('app').table('recipe', { name: text('name') })
const recipeTouched = pgTrigger('recipe_touched', {
  events: ['update'],
  forEach: 'row',
  function: touch,
  table: appRecipe,
  timing: 'before',
})

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const daterange = customType<{ data: string; }>({ dataType: () => {
  return 'daterange'
} })

const hotel = pgTable('hotel', { id: uuid('id').primaryKey(), name: text('name') }, (table) => {
  return [
    index('ix_hotel_name_trgm').using('gin', sql`${table.name} gin_trgm_ops`),
  ]
})

const hotelRateColumns = pgTable('hotel_rate', { hotelId: uuid('hotel_id').notNull(), valid: daterange('valid').notNull() })

const hotelRate = withoutOverlaps(hotelRateColumns, {
  name: 'hotel_rate_pkey',
  columns: [hotelRateColumns.hotelId],
  constraint: 'primary key',
  period: hotelRateColumns.valid,
})

const login = withPrivileges(pgTable('login', { name: text('name') }), { app: ['SELECT', 'INSERT'], reporting: ['SELECT'] })

const hotelHasRoom = pgFunction('hotel_has_room', { body: 'BEGIN RETURN NULL; END;', language: 'plpgsql', returns: 'trigger' })

const hotelRoomChecked = pgTrigger('ck_hotel_has_room', {
  events: ['delete'],
  forEach: 'row',
  function: hotelHasRoom,
  table: pgTable('hotel_room', { hotelId: uuid('hotel_id').notNull() }),
  timing: 'after',
})

const extensions = { btreeGist: pgExtension('btree_gist'), pgTrgm: pgExtension('pg_trgm', { ifNotExists: true }) }

describe(collectSqlObjects, () => {
  it('should collect extensions, constraints without overlaps, privileges, functions and triggers, by key', () => {
    const objects = collectSqlObjects([{ hotel, hotelRate, hotelRoomChecked }, { login, ...extensions }])

    expect(objects.map(({ extension, key }) => {
      return [key, extension]
    })).toStrictEqual([
      ['extension:btree_gist', true],
      ['extension:pg_trgm', true],
      ['function:hotel_has_room()', false],
      ['privileges:login:app', false],
      ['privileges:login:reporting', false],
      ['trigger:hotel_room:ck_hotel_has_room', false],
      ['without_overlaps:hotel_rate:hotel_rate_pkey', false],
    ])

    const grants = ['REVOKE ALL ON "login" FROM "app";', 'GRANT SELECT, INSERT ON "login" TO "app";']

    expect(objects.find(({ key }) => {
      return key === 'privileges:login:app'
    })).toStrictEqual({
      create: grants,
      drop: ['REVOKE ALL ON "login" FROM "app";'],
      extension: false,
      key: 'privileges:login:app',
      replace: { signature: 'login', statements: grants },
    })
    expect(objects.find(({ key }) => {
      return key === 'without_overlaps:hotel_rate:hotel_rate_pkey'
    })).toStrictEqual({
      create: [
        'ALTER TABLE "hotel_rate" ADD CONSTRAINT "hotel_rate_pkey" PRIMARY KEY ("hotel_id", "valid" WITHOUT OVERLAPS);',
      ],
      drop: ['ALTER TABLE "hotel_rate" DROP CONSTRAINT IF EXISTS "hotel_rate_pkey";'],
      extension: false,
      key: 'without_overlaps:hotel_rate:hotel_rate_pkey',
    })
    expect(objects.find(({ key }) => {
      return key === 'extension:pg_trgm'
    })).toStrictEqual({
      create: ['CREATE EXTENSION IF NOT EXISTS "pg_trgm";'],
      drop: ['DROP EXTENSION IF EXISTS "pg_trgm";'],
      extension: true,
      key: 'extension:pg_trgm',
      replace: { signature: '{"schema":null}', statements: ['ALTER EXTENSION "pg_trgm" UPDATE;'] },
    })
  })

  it('should key the objects of a table by its schema', () => {
    const recipe = withPrivileges(pgSchema('app').table('recipe', { name: text('name') }), { app: ['SELECT'] })

    expect(collectSqlObjects([{ recipe }])).toStrictEqual([
      expect.objectContaining({ drop: ['REVOKE ALL ON "app"."recipe" FROM "app";'], key: 'privileges:app.recipe:app' }),
    ])
  })

  it('should reject two declarations of an extension that differ', () => {
    expect(() => {
      return collectSqlObjects([{ a: pgExtension('pg_trgm') }, { b: pgExtension('pg_trgm', { version: '1.6' }) }])
    }).toThrow(
      'Two different objects are named extension:pg_trgm',
    )
  })

  it('should collect an object exported twice once', () => {
    expect(collectSqlObjects([{ login }, { again: login, login }]).map(({ key }) => {
      return key
    })).toStrictEqual([
      'privileges:login:app',
      'privileges:login:reporting',
    ])
  })

  it('should require the extensions the indexes and constraints without overlaps need', () => {
    expect(() => {
      return collectSqlObjects([{ hotel, hotelRate }])
    }).toThrow(
      'Declare the extensions the schema needs with pgExtension(): pg_trgm (hotel), btree_gist (hotel_rate)',
    )
  })

  it('should read the operator class set on an index column', () => {
    const city = pgTable('city', { name: text('name') }, (table) => {
      return [
        index('ix_city_name_trgm').using('gist', table.name.op('gist_trgm_ops')),
      ]
    })

    expect(() => {
      return collectSqlObjects([{ city }])
    }).toThrow('pg_trgm (city)')
  })

  describe('pgFunction and pgTrigger definitions', () => {
    it('should collect a function under its name and input types', () => {
      expect(collectSqlObjects([{ add }])).toStrictEqual([
        {
          create: [createFunctionSql(add)],
          drop: [dropFunctionSql(add)],
          extension: false,
          key: 'function:add(integer, integer)',
          replace: { signature: replaceableSignature(add), statements: [replaceFunctionSql(add)] },
        },
      ])
    })

    it('should take EXECUTE from PUBLIC with the function, and grant it to each role as an object of its own', () => {
      const audited = pgFunction('audited', { body: 'SELECT 1', execute: ['app'], language: 'sql', returns: 'integer' })
      const revokePublic = revokePublicExecuteSql(audited)

      expect(collectSqlObjects([{ audited }])).toStrictEqual([
        {
          create: [grantExecuteSql(audited, 'app')],
          dependsOn: ['function:audited()'],
          drop: [revokeExecuteSql(audited, 'app')],
          extension: false,
          key: 'execute:audited():app',
        },
        {
          create: [createFunctionSql(audited), revokePublic],
          drop: [dropFunctionSql(audited)],
          extension: false,
          key: 'function:audited()',
          replace: { signature: replaceableSignature(audited), statements: [replaceFunctionSql(audited), revokePublic] },
        },
      ])
    })

    it('should collect a trigger under its relation and name, after the pgFunction it executes', () => {
      expect(collectSqlObjects([{ recipeTouched, touch }])).toStrictEqual([
        {
          create: [createFunctionSql(touch)],
          drop: [dropFunctionSql(touch)],
          extension: false,
          key: 'function:app.touch()',
          replace: { signature: replaceableSignature(touch), statements: [replaceFunctionSql(touch)] },
        },
        {
          create: [createTriggerSql(recipeTouched)],
          dependsOn: ['function:app.touch()'],
          drop: [dropTriggerSql(recipeTouched)],
          extension: false,
          key: 'trigger:app.recipe:recipe_touched',
        },
      ])
    })

    it('should collect a trigger that executes a function by reference without a dependency', () => {
      const trigger = pgTrigger('recipe_touched', {
        events: ['update'],
        forEach: 'row',
        function: { name: 'touch' },
        table: { name: 'recipe' },
        timing: 'before',
      })

      expect(collectSqlObjects([{ trigger }])).toStrictEqual([
        expect.not.objectContaining({ dependsOn: expect.anything() as unknown }) as unknown,
      ])
    })

    it('should collect the pgFunction of a trigger without its export', () => {
      expect(collectSqlObjects([{ recipeTouched }]).map(({ key }) => {
        return key
      })).toStrictEqual([
        'function:app.touch()',
        'trigger:app.recipe:recipe_touched',
      ])
    })

    it('should collect the items of exported arrays and plain objects', () => {
      expect(collectSqlObjects([{ functions: { add }, triggers: [recipeTouched] }]).map(({ key }) => {
        return key
      })).toStrictEqual([
        'function:add(integer, integer)',
        'function:app.touch()',
        'trigger:app.recipe:recipe_touched',
      ])
    })

    it('should not look into the options of a definition', () => {
      const withSupport = pgFunction('f', { body: 'SELECT', language: 'sql', returns: 'void', support: add })

      expect(collectSqlObjects([{ withSupport }]).map(({ key }) => {
        return key
      })).toStrictEqual(['function:f()'])
    })
  })
})
