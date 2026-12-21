import { sql } from 'drizzle-orm'
import { assert, describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { event, recipe } from '../test-utilities.ts'

import {
  sqlTypeOf,
  valueDecoder,
  withSqlType,
  withSqlTypeOf,
} from './expression.ts'

import type { SQL } from 'drizzle-orm'

import type { ElementOf } from './expression.ts'

describe('expression', () => {
  describe('type ElementOf', () => {
    it('should type the values of an expression', () => {
      expectTypeOf<ElementOf<typeof recipe.title>>().toEqualTypeOf<string>()
      expectTypeOf<ElementOf<typeof recipe.authorId>>().toEqualTypeOf<number | null>()
      expectTypeOf<ElementOf<typeof recipe.tags>>().toEqualTypeOf<string[]>()
      expectTypeOf<ElementOf<typeof event.day>>().toEqualTypeOf<Temporal.PlainDate | null>()
      expectTypeOf<ElementOf<ReturnType<typeof distinct<typeof recipe.title>>>>().toEqualTypeOf<string>()
      expectTypeOf<ElementOf<SQL<{ id: number; }>>>().toEqualTypeOf<{ id: number; }>()
      expectTypeOf<ElementOf<SQL>>().toEqualTypeOf<unknown>()
    })
  })

  describe(valueDecoder, () => {
    it('should decode values as the column decodes them, inside distinct() or not', () => {
      expect(valueDecoder(recipe.createdAt)('2024-01-01 10:00:00')).toStrictEqual(
        new Date('2024-01-01T10:00:00Z')
      )

      const day = valueDecoder(distinct(event.day))('2024-01-02')

      assert.instanceOf(day, Temporal.PlainDate)

      expect(day.toString()).toBe('2024-01-02')
    })

    it('should decode values of an SQL expression with its mapWith() decoder, inside distinct() or not', () => {
      const tripled = sql`${recipe.authorId} * 3`.mapWith(Number)

      expect(valueDecoder(tripled)('9')).toBe(9)
      expect(valueDecoder(distinct(tripled))('9')).toBe(9)
    })

    it('should keep null, and the values of SQL expressions without decoder', () => {
      expect(valueDecoder(recipe.createdAt)(null)).toBeNull()
      expect(valueDecoder(sql`${recipe.authorId}`.mapWith(Number))(null)).toBeNull()
      expect(valueDecoder(sql`${recipe.createdAt}`)('2024-01-01 10:00:00')).toBe(
        '2024-01-01 10:00:00'
      )
    })
  })

  describe('SQL type registry', () => {
    it('should register a PostgreSQL type, or the expression whose type is the same', () => {
      const today = withSqlType(sql`current_date`, 'date')
      const firstDay = withSqlTypeOf(sql`min(${event.day})`, event.day)

      expect(sqlTypeOf(today)).toBe('date')
      expect(sqlTypeOf(firstDay)).toBe(event.day)
      expect(sqlTypeOf(sql`current_date`)).toBeUndefined()
    })
  })
})
