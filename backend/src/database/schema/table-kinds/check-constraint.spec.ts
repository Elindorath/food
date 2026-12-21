import { getTableConfig, integer, pgTable } from 'drizzle-orm/pg-core'
import { between } from 'drizzle-pg-dialect/comparison/comparison'
import { lower } from 'drizzle-pg-dialect/lower-upper/lower-upper'
import { recipe, render } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it } from 'vitest'

import { checkConstraint } from './check-constraint.ts'

describe(checkConstraint, () => {
  it('should write its values as literals, as drizzle-kit reads the constraint text only', () => {
    const rating = pgTable('rating', { value: integer('value').notNull() }, (table) => {
      return [
        checkConstraint('ck_rating_value', between(table.value, 1, 5)),
      ]
    })
    const [constraint] = getTableConfig(rating).checks

    expect(constraint?.name).toBe('ck_rating_value')
    expect(constraint === undefined ? undefined : render(constraint.value)).toStrictEqual({
      parameters: [],
      text: '"rating"."value" between 1 and 5',
    })
  })

  it('should only accept a boolean condition', () => {
    // eslint-disable-next-line unicorn/consistent-function-scoping -- The ts-expect-error directive is the real test here
    const invalidCall = () => {
      // @ts-expect-error: TS2345 because text isn't a boolean
      return checkConstraint('ck_recipe_title', lower(recipe.title))
    }

    expect(invalidCall).toBeTypeOf('function')
  })
})
