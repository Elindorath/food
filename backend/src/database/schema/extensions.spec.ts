import { collectSqlObjects } from 'drizzle-pg-extended'
import { describe, expect, it } from 'vitest'

import { importSchemaModules } from '../../testing/import-schema-modules.ts'

describe('extensions', () => {
  it('should declare every extension the schema needs', async () => {
    expect.assertions(1)

    const modules = await importSchemaModules()

    expect(collectSqlObjects(modules).filter(({ extension }) => {
      return extension
    }).map(({ key }) => {
      return key
    })).toStrictEqual([
      'extension:pg_trgm',
      'extension:unaccent',
    ])
  })
})
