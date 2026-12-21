import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { arrayContained, arrayContains, arrayOverlaps } from './array-operators.ts'

describe.each([
  { compare: arrayContains, operator: '@>' },
  { compare: arrayContained, operator: '<@' },
  { compare: arrayOverlaps, operator: '&&' },
])('$operator', ({ compare, operator }) => {
  it.for([
    { name: 'values', parameters: ['{"dessert","vegan"}'], right: ['dessert', 'vegan'] as const },
    { name: 'no value', parameters: ['{}'], right: [] as const },
  ])('should render $name, sent as a parameter encoded by the column', ({ parameters, right }) => {
    expect(render(compare(recipe.tags, right))).toStrictEqual({ parameters, text: `"recipe"."tags" ${operator} $1` })
  })

  it('should render an array expression', () => {
    expect(render(compare(recipe.tags, sql<string[]>`array['vegan']`))).toStrictEqual({
      parameters: [],
      text: `"recipe"."tags" ${operator} array['vegan']`,
    })
  })

  it('should type the test as null when an operand can be', async () => {
    expect.assertions(1)

    const rows = await databaseReturning([[true, null]])
      .select({
        notNull: compare(recipe.tags, ['vegan']),
        nullable: compare(recipe.tags, sql<string[] | null>`null`),
      })
      .from(recipe)

    expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ notNull: boolean; nullable: boolean | null; }>>()

    expect(rows).toStrictEqual([{ notNull: true, nullable: null }])
  })

  it('should only accept arrays of the same type', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        // @ts-expect-error: TS2345 because A number isn't text
        return compare(recipe.tags, [1])
      },
      () => {
        // @ts-expect-error: TS2345 because The elements are an array
        return compare(recipe.tags, 'vegan')
      },
      () => {
        // @ts-expect-error: TS2345 because Text isn't an array
        return compare(recipe.title, ['vegan'])
      },
      () => {
        // @ts-expect-error: TS2345 because Numbers aren't text
        return compare(recipe.tags, sql<number[]>`array[1]`)
      },
      () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
        return compare(distinct(recipe.tags), ['vegan'])
      },
    ]

    expect(invalidCalls).toHaveLength(5)
  })
})
