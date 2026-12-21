import { describe, expect, it } from 'vitest'

import { recipe, render } from '../test-utilities.ts'

import { arrayPosition, cardinality } from './array-functions.ts'

describe('arrayFunctions', () => {
  describe(cardinality, () => {
    it('should render the number of elements', () => {
      expect(render(cardinality(recipe.tags))).toStrictEqual({ parameters: [], text: 'cardinality("recipe"."tags")' })
    })

    it('should only accept an array', () => {
    // @ts-expect-error: TS2345 because text isn't an array
      expect(render(cardinality(recipe.title)).text).toBe('cardinality("recipe"."title")')
    })
  })

  describe(arrayPosition, () => {
    it.for([
      { name: 'an element', element: 'vegan', parameters: ['vegan'] },
      { name: 'NULL', element: null, parameters: [null] },
    ])('should render the position of $name, sent as a parameter', ({ element, parameters }) => {
      expect(render(arrayPosition(recipe.tags, element))).toStrictEqual({ parameters, text: 'array_position("recipe"."tags", $1)' })
    })

    it('should only accept an element of the type of the elements', () => {
    // @ts-expect-error: TS2345 because a number in an array of text
      expect(render(arrayPosition(recipe.tags, 1)).parameters).toStrictEqual([1])
    })
  })
})
