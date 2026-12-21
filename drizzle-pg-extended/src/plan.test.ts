import { describe, expect, it } from 'vitest'

import { plan } from './plan.ts'

import type { SqlObject } from './sql-object.ts'

function extension(name: string): SqlObject {
  return { create: [`create ${name}`], drop: [`drop ${name}`], extension: true, key: `extension:${name}` }
}

function object(name: string, version = 1, dependsOn?: string[]): SqlObject {
  return {
    create: [`create ${name} v${version}`],
    drop: [`drop ${name} v${version}`],
    extension: false,
    key: name,
    ...(dependsOn !== undefined && { dependsOn }),
  }
}

// The postgis extension at `version`, in `schema`, which an update keeps.
function updatable(version: number, schema: string): SqlObject {
  return {
    ...extension('postgis'),
    create: [`create postgis v${version} in ${schema}`],
    drop: [`drop postgis v${version}`],
    replace: { signature: schema, statements: [`update postgis to v${version}`] },
  }
}

describe(plan, () => {
  describe('on an empty database', () => {
    const current = [extension('pg_trgm'), object('privileges:login')]

    it('should create the extensions before the schema', () => {
      expect(plan([], current, 'pre')).toStrictEqual({ objects: [extension('pg_trgm')], statements: ['create pg_trgm'] })
    })

    it('should create the other objects after it', () => {
      expect(plan([extension('pg_trgm')], current, 'post')).toStrictEqual({
        objects: current,
        statements: ['create privileges:login v1'],
      })
    })
  })

  it('should write nothing when nothing changed', () => {
    const current = [extension('pg_trgm'), object('privileges:login')]

    expect(plan(current, current, 'pre').statements).toStrictEqual([])
    expect(plan(current, current, 'post').statements).toStrictEqual([])
  })

  describe('an object that changed', () => {
    const previous = [object('temporal_key:pk_rate')]
    const current = [object('temporal_key:pk_rate', 2)]

    it('should drop it before the schema migration', () => {
      expect(plan(previous, current, 'pre')).toStrictEqual({ objects: [], statements: ['drop temporal_key:pk_rate v1'] })
    })

    it('should create it again after it', () => {
      expect(plan([], current, 'post')).toStrictEqual({ objects: current, statements: ['create temporal_key:pk_rate v2'] })
    })
  })

  it('should drop an object that went away before the schema migration', () => {
    expect(plan([object('privileges:login')], [], 'pre')).toStrictEqual({ objects: [], statements: ['drop privileges:login v1'] })
  })

  it('should drop an extension that went away after the schema migration', () => {
    expect(plan([extension('pg_trgm')], [], 'pre').statements).toStrictEqual([])
    expect(plan([extension('pg_trgm')], [], 'post')).toStrictEqual({ objects: [], statements: ['drop pg_trgm'] })
  })

  it('should do the work of pre after the schema migration when pre did not run', () => {
    const previous = [object('privileges:login')]
    const current = [extension('unaccent'), object('privileges:login', 2)]

    expect(plan(previous, current, 'post').statements).toStrictEqual([
      'drop privileges:login v1',
      'create unaccent',
      'create privileges:login v2',
    ])
  })

  describe('objects that depend on others', () => {
    // Keys sort the dependent first, so that the order cannot come from them.
    const previous = [object('a:trigger', 1, ['z:function']), object('z:function')]

    it('should create the dependencies first', () => {
      expect(plan([], previous, 'post').statements).toStrictEqual(['create z:function v1', 'create a:trigger v1'])
    })

    it('should drop the dependents first', () => {
      expect(plan(previous, [], 'pre').statements).toStrictEqual(['drop a:trigger v1', 'drop z:function v1'])
    })

    it('should drop and create again an object whose dependency changed', () => {
      const current = [object('a:trigger', 1, ['z:function']), object('z:function', 2)]
      const pre = plan(previous, current, 'pre')

      expect(pre).toStrictEqual({ objects: [], statements: ['drop a:trigger v1', 'drop z:function v1'] })
      expect(plan(pre.objects, current, 'post').statements).toStrictEqual(['create z:function v2', 'create a:trigger v1'])
    })

    it('should keep the dependencies of an object that changed', () => {
      const current = [object('a:trigger', 2, ['z:function']), object('z:function')]

      expect(plan(previous, current, 'pre')).toStrictEqual({ objects: [previous[1]], statements: ['drop a:trigger v1'] })
    })
  })

  describe('an object that can be replaced', () => {
    function replaceable(version: number, signature: string): SqlObject {
      return {
        ...object('z:function', version),
        replace: { signature, statements: [`replace z:function v${version}`] },
      }
    }

    const trigger = object('a:trigger', 1, ['z:function'])
    const previous = [trigger, replaceable(1, 'returns integer')]

    it('should be replaced in place, with what depends on it kept, when its signature is the same', () => {
      const current = [trigger, replaceable(2, 'returns integer')]
      const pre = plan(previous, current, 'pre')

      expect(pre).toStrictEqual({ objects: previous, statements: [] })
      expect(plan(pre.objects, current, 'post')).toStrictEqual({ objects: current, statements: ['replace z:function v2'] })
    })

    it('should be dropped and created again, with what depends on it, when its signature changed', () => {
      const current = [trigger, replaceable(2, 'returns bigint')]
      const pre = plan(previous, current, 'pre')

      expect(pre).toStrictEqual({ objects: [], statements: ['drop a:trigger v1', 'drop z:function v1'] })
      expect(plan(pre.objects, current, 'post').statements).toStrictEqual(['create z:function v2', 'create a:trigger v1'])
    })

    it('should be dropped and created again when the saved state cannot replace it', () => {
      const current = [replaceable(2, 'returns integer')]

      expect(plan([object('z:function')], current, 'post').statements).toStrictEqual([
        'drop z:function v1',
        'create z:function v2',
      ])
    })
  })

  describe('an extension that changed', () => {
    it('should be updated before the schema migration when its schema is the same', () => {
      const current = [updatable(2, 'public')]
      const pre = plan([updatable(1, 'public')], current, 'pre')

      expect(pre).toStrictEqual({ objects: current, statements: ['update postgis to v2'] })
      expect(plan(pre.objects, current, 'post').statements).toStrictEqual([])
    })

    it('should be dropped and created again before the schema migration when its schema changed', () => {
      const current = [updatable(1, 'gis')]
      const pre = plan([updatable(1, 'public')], current, 'pre')

      expect(pre).toStrictEqual({ objects: current, statements: ['drop postgis v1', 'create postgis v1 in gis'] })
      expect(plan(pre.objects, current, 'post').statements).toStrictEqual([])
    })

    it('should be updated after the schema migration when pre did not run', () => {
      expect(plan([updatable(1, 'public')], [updatable(2, 'public')], 'post').statements).toStrictEqual([
        'update postgis to v2',
      ])
    })
  })
})
