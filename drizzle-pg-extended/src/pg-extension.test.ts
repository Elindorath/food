import { describe, expect, it } from 'vitest'

import { isPgExtension, pgExtension } from './pg-extension.ts'

describe(pgExtension, () => {
  it('should keep the name and the options, frozen', () => {
    const extension = pgExtension('postgis', { cascade: true, ifNotExists: true, schema: 'gis', version: '3.5.0' })

    expect(Object.fromEntries(Object.entries(extension))).toStrictEqual({
      name: 'postgis',
      cascade: true,
      ifNotExists: true,
      schema: 'gis',
      version: '3.5.0',
    })
    expect(Object.isFrozen(extension)).toBe(true)

    const exported: unknown = extension

    expect(isPgExtension(exported)).toBe(true)
  })

  it('should need no options', () => {
    expect(Object.fromEntries(Object.entries(pgExtension('pg_trgm')))).toStrictEqual({ name: 'pg_trgm' })
  })

  it.for<[string, string, unknown, string]>([
    ['an empty name', '', {}, 'pgExtension name must be a non-empty string, got ""'],
    ['a name longer than an identifier', 'x'.repeat(64), {}, 'pgExtension name must be at most 63 bytes'],
    ['options that are not an object', 'pg_trgm', [], "pgExtension('pg_trgm') options must be an object"],
    ['an empty schema', 'pg_trgm', { schema: ' ' }, "pgExtension('pg_trgm') schema must be a non-empty string"],
    ['an empty version', 'pg_trgm', { version: '' }, "pgExtension('pg_trgm') version must be a non-empty string"],
    ['a version that is not text', 'pg_trgm', { version: 1.6 }, "pgExtension('pg_trgm') version must be a non-empty string"],
    ['ifNotExists that is not a boolean', 'pg_trgm', { ifNotExists: 'yes' }, "pgExtension('pg_trgm') ifNotExists must be a boolean"],
    ['cascade that is not a boolean', 'pg_trgm', { cascade: 1 }, "pgExtension('pg_trgm') cascade must be a boolean"],
  ])('should reject %s', ([, name, options, message]) => {
    expect(() => {
      // @ts-expect-error: TS2345 because the options of the cases are `unknown`, so that the invalid ones can be passed
      return pgExtension(name, options)
    }).toThrow(message)
  })

  it('should tell an extension from other values', () => {
    expect(isPgExtension({ name: 'pg_trgm' })).toBe(false)
    expect(isPgExtension(null)).toBe(false)
  })
})
