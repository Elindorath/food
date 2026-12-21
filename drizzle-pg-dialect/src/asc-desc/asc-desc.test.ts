import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { recipe, render } from '../test-utilities.ts'

import { asc, desc, sortKeys } from './asc-desc.ts'

describe('ascDesc', () => {
  describe.each([
    { direction: 'asc', sortKey: asc },
    { direction: 'desc', sortKey: desc },
  ])('$direction', ({ direction, sortKey }) => {
    it.for([
      { name: 'a column', expression: sortKey(recipe.subtitle), text: `"recipe"."subtitle" ${direction}` },
      { name: 'an expression', expression: sortKey(lower(recipe.subtitle)), text: `lower("recipe"."subtitle") ${direction}` },
      {
        name: 'NULL values first',
        expression: sortKey(recipe.subtitle, { nulls: 'first' }),
        text: `"recipe"."subtitle" ${direction} nulls first`,
      },
      {
        name: 'NULL values last',
        expression: sortKey(recipe.subtitle, { nulls: 'last' }),
        text: `"recipe"."subtitle" ${direction} nulls last`,
      },
    ])('should sort $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })

    it('should reject DISTINCT and unknown NULL positions', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return sortKey(distinct(recipe.subtitle))
        },
        () => {
        // @ts-expect-error: TS2322 because NULL values go first or last
          return sortKey(recipe.subtitle, { nulls: 'middle' })
        },
      ]

      expect(invalidCalls).toHaveLength(2)
    })
  })

  describe(sortKeys, () => {
    const queryBuilder = new QueryBuilder()

    it('should sort a query by each key', () => {
      const query = queryBuilder
        .select({ id: recipe.id })
        .from(recipe)
        .orderBy(sortKeys(desc(recipe.createdAt, { nulls: 'last' }), lower(recipe.title), recipe.id))
        .toSQL()

      expect(query.sql).toBe(
        'select "id" from "recipe" order by "recipe"."created_at" desc nulls last, lower("recipe"."title"), "recipe"."id"',
      )
    })

    it.for([
      { key: 'a raw expression', sortKey: sql`random()` },
      { key: 'a name', sortKey: sql`${sql.identifier('title')}` },
      { key: 'an expression of a parameter and a column', sortKey: sql`${recipe.authorId} = ${1}` },
    ])('should accept $key', ({ sortKey }) => {
      expect(() => {
        return sortKeys(sortKey)
      }).not.toThrow()
    })

    it.for([
      { key: 'a parameter', sortKey: sql`${'title'}` },
      { key: 'a sorted parameter', sortKey: desc(sql`${'title'}`, { nulls: 'first' }) },
      { key: 'a later parameter', sortKey: asc(sql`${1}`) },
    ])('should reject $key', ({ sortKey }) => {
      expect(() => {
        return sortKeys(recipe.id, sortKey)
      }).toThrow('sorts by a constant')
    })
  })
})
