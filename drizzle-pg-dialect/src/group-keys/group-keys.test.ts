import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { count } from '../count/count.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { recipe, render } from '../test-utilities.ts'

import { groupKeys } from './group-keys.ts'

describe(groupKeys, () => {
  it('should render columns and expressions', () => {
    expect(render(groupKeys(recipe.authorId, lower(recipe.title)))).toStrictEqual({
      parameters: [],
      text: '"recipe"."author_id", lower("recipe"."title")',
    })
  })

  it('should group a query', () => {
    const queryBuilder = new QueryBuilder()
    const query = queryBuilder
      .select({ authorId: recipe.authorId, recipes: count() })
      .from(recipe)
      .groupBy(groupKeys(recipe.authorId))
      .toSQL()

    expect(query.sql).toBe('select "author_id", count(*) from "recipe" group by "recipe"."author_id"')
  })

  it('should reject a parameter, which groups by a constant', () => {
    expect(() => {
      return groupKeys(recipe.authorId, sql`${1}`)
    }).toThrow('A grouping key made of parameters only groups by a constant')
  })
})
