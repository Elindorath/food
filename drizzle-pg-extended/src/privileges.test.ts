import { pgSchema, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { readPrivileges, withPrivileges } from './privileges.ts'
import { grantPrivilegesSql, revokePrivilegesSql } from './privileges-sql.ts'

const login = pgTable('login', { name: text('name') })

describe('privileges', () => {
  describe(withPrivileges, () => {
    it('should store the privileges on the table', () => {
      const table = withPrivileges(pgTable('session', { name: text('name') }), { app: ['SELECT', 'INSERT'], reporting: [] })

      expect(readPrivileges(table)).toStrictEqual({ app: ['SELECT', 'INSERT'], reporting: [] })
    })

    it('should keep a frozen copy', () => {
      const privileges = { app: ['SELECT' as const] }
      const table = withPrivileges(pgTable('session', { name: text('name') }), privileges)

      privileges.app.push('SELECT')

      expect(readPrivileges(table)).toStrictEqual({ app: ['SELECT'] })
      expect(Object.isFrozen(readPrivileges(table)?.app)).toBe(true)
    })

    it('should give nothing for a table without privileges', () => {
      expect(readPrivileges(login)).toBeUndefined()
    })

    it('should reject an unknown privilege', () => {
      expect(() => {
        // @ts-expect-error: TS2322 because READ is not a privilege of a table
        return withPrivileges(pgTable('t', {}), { app: ['READ'] })
      }).toThrow(
        'withPrivileges role app privilege must be one of SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN, got "READ"',
      )
    })

    it('should reject a privilege listed twice', () => {
      expect(() => {
        return withPrivileges(pgTable('t', {}), { app: ['SELECT', 'SELECT'] })
      }).toThrow(
        'withPrivileges role app lists a privilege twice: SELECT, SELECT',
      )
    })

    it('should reject a role name Postgres would truncate', () => {
      expect(() => {
        return withPrivileges(pgTable('t', {}), { ['r'.repeat(64)]: ['SELECT'] })
      }).toThrow('must be at most 63 bytes')
    })
  })

  describe(grantPrivilegesSql, () => {
    it('should replace the privileges of the role with the declared ones', () => {
      expect(grantPrivilegesSql(login, 'app', ['SELECT', 'INSERT'])).toStrictEqual([
        'REVOKE ALL ON "login" FROM "app";',
        'GRANT SELECT, INSERT ON "login" TO "app";',
      ])
    })

    it('should grant nothing to a role without privileges', () => {
      expect(grantPrivilegesSql(login, 'app', [])).toStrictEqual(['REVOKE ALL ON "login" FROM "app";'])
    })

    it('should qualify the table with its schema', () => {
      expect(grantPrivilegesSql(pgSchema('app').table('login', { name: text('name') }), 'app', ['SELECT'])).toStrictEqual([
        'REVOKE ALL ON "app"."login" FROM "app";',
        'GRANT SELECT ON "app"."login" TO "app";',
      ])
    })
  })

  describe(revokePrivilegesSql, () => {
    it('should take back every privilege of the role', () => {
      expect(revokePrivilegesSql(login, 'app')).toBe('REVOKE ALL ON "login" FROM "app";')
    })
  })
})
