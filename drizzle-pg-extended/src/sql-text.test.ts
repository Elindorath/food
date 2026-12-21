import { sql } from 'drizzle-orm'
import { integer, PgDialect, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { dollarQuote, qualifiedName, quoteIdentifier, quoteLiteral, renderSqlText } from './sql-text.ts'

describe('sqlText', () => {
  describe(quoteIdentifier, () => {
    it('should quote and double inner quotes', () => {
      expect(quoteIdentifier('user name')).toBe('"user name"')
      expect(quoteIdentifier('a"b')).toBe('"a""b"')
    })
  })

  describe(qualifiedName, () => {
    it('should prefix the schema when there is one', () => {
      expect(qualifiedName('post', 'app')).toBe('"app"."post"')
      expect(qualifiedName('post')).toBe('"post"')
    })
  })

  describe(quoteLiteral, () => {
    it('should quote and double inner quotes', () => {
      expect(quoteLiteral("it's")).toBe("'it''s'")
    })
  })

  describe(dollarQuote, () => {
    it('should use a tag the body does not contain', () => {
      expect(dollarQuote('SELECT 1')).toBe('$body$\nSELECT 1\n$body$')
      expect(dollarQuote('SELECT $body$ || $body_1$')).toBe('$body_2$\nSELECT $body$ || $body_1$\n$body_2$')
    })
  })

  describe(renderSqlText, () => {
    const post = pgTable('post', { id: integer('id') })

    it('should keep a string as it is', () => {
      expect(renderSqlText('SELECT 1')).toBe('SELECT 1')
    })

    it('should inline the values of a sql template, without changing it', () => {
      const text = sql`${post.id} > ${5} AND title = ${"it's"}`

      expect(renderSqlText(text)).toBe(`"post"."id" > 5 AND title = 'it''s'`)

      const dialect = new PgDialect()

      expect(dialect.sqlToQuery(text)).toMatchObject({ params: [5, "it's"], sql: '"post"."id" > $1 AND title = $2' })
    })
  })
})
