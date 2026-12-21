import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { isNotNull, isNull } from './is-null.ts'

describe.each([
  { name: 'isNull', operator: isNull, text: 'is null' },
  { name: 'isNotNull', operator: isNotNull, text: 'is not null' },
])('$name', ({ operator, text }) => {
  it('should render the test of a column', () => {
    expect(render(operator(recipe.subtitle))).toStrictEqual({ parameters: [], text: `"recipe"."subtitle" ${text}` })
  })

  it('should render the test of an expression', () => {
    expect(render(operator(lower(recipe.subtitle)))).toStrictEqual({
      parameters: [],
      text: `lower("recipe"."subtitle") ${text}`,
    })
  })

  it('should type the test as a boolean', async () => {
    expect.assertions(1)

    const rows = await databaseReturning([[true]])
      .select({ subtitle: operator(recipe.subtitle) })
      .from(recipe)

    expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: boolean; }>>()

    expect(rows).toStrictEqual([{ subtitle: true }])
  })

  it('should reject DISTINCT', () => {
    // Never called: only its type is checked
    expectTypeOf(() => {
      // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
      return operator(distinct(recipe.subtitle))
    }).toBeFunction()
  })
})
