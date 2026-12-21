import { describe, expect, it } from 'vitest'

import { pgExtension } from './pg-extension.ts'
import { createExtensionSql, dropExtensionSql, updatableSignature, updateExtensionSql } from './pg-extension-sql.ts'

const postgis = pgExtension('postgis', { cascade: true, ifNotExists: true, schema: 'gis', version: "3.5.0'" })

describe('pgExtensionSql', () => {
  describe(createExtensionSql, () => {
    it('should write only the clauses it sets', () => {
      expect(createExtensionSql(pgExtension('pg_trgm'))).toBe('CREATE EXTENSION "pg_trgm";')
    })

    it('should write every clause', () => {
      expect(createExtensionSql(postgis)).toBe(
        `CREATE EXTENSION IF NOT EXISTS "postgis" SCHEMA "gis" VERSION '3.5.0''' CASCADE;`,
      )
    })
  })

  describe(dropExtensionSql, () => {
    it('should drop it if it exists', () => {
      expect(dropExtensionSql(postgis)).toBe('DROP EXTENSION IF EXISTS "postgis";')
    })
  })

  describe(updateExtensionSql, () => {
    it('should update to the declared version', () => {
      expect(updateExtensionSql(postgis)).toBe(`ALTER EXTENSION "postgis" UPDATE TO '3.5.0''';`)
    })

    it('should update to the default version without one', () => {
      expect(updateExtensionSql(pgExtension('pg_trgm'))).toBe('ALTER EXTENSION "pg_trgm" UPDATE;')
    })
  })

  describe(updatableSignature, () => {
    it('should change with the schema only', () => {
      const signature = updatableSignature(pgExtension('pg_trgm'))

      expect(updatableSignature(pgExtension('pg_trgm', { cascade: true, ifNotExists: true, version: '1.6' }))).toBe(signature)
      expect(updatableSignature(pgExtension('pg_trgm', { schema: 'extensions' }))).not.toBe(signature)
    })
  })
})
