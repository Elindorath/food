import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { recipe, render } from '../test-utilities.ts'

import { distinct, isDistinct } from './distinct.ts'

import type { Distinct } from './distinct.ts'

describe(distinct, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a column',
        expression: distinct(recipe.authorId).getSQL(),
        parameters: [],
        text: 'distinct "recipe"."author_id"',
      },
      {
        name: 'a row',
        expression: distinct(sql`(${recipe.authorId}, ${recipe.title})`).getSQL(),
        parameters: [],
        text: 'distinct ("recipe"."author_id", "recipe"."title")',
      },
      {
        name: 'an expression with parameters',
        expression: distinct(sql`${recipe.id} + ${1}`).getSQL(),
        parameters: [1],
        text: 'distinct "recipe"."id" + $1',
      },
      {
        name: 'without parentheses as a function argument',
        expression: sql`string_agg(${distinct(recipe.title)}, ', ')`,
        parameters: [],
        text: `string_agg(distinct "recipe"."title", ', ')`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  it('should keep the wrapped expression', () => {
    const wrapped = distinct(recipe.title)

    expectTypeOf<typeof wrapped>().toEqualTypeOf<Distinct<typeof recipe.title>>()

    expect(wrapped.expression).toBe(recipe.title)
  })

  describe(isDistinct, () => {
    it.for([
      { name: 'distinct()', expected: true, value: distinct(recipe.id) },
      { name: 'a column', expected: false, value: recipe.id },
      {
        name: 'raw SQL starting with DISTINCT',
        expected: false,
        value: sql`distinct ${recipe.id}`,
      },
    ])('should return $expected for $name', ({ expected, value }) => {
      expect(isDistinct(value)).toBe(expected)
    })
  })
})
