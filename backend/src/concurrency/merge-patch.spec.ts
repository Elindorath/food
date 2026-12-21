import { describe, expect, it } from 'vitest'

import { applyMergePatch, isAlreadyApplied } from './merge-patch.ts'

const recipe = { description: 'Crisp.', steps: [{ instruction: 'Cut.' }, { instruction: 'Bake.' }], timing: { cook: 'PT30M', prep: 'PT10M' }, title: 'Tart' }

describe('merge-patch', () => {
  describe(applyMergePatch, () => {
    it('should set the members of the patch and keep the others', () => {
      expect.assertions(1)

      expect(applyMergePatch(recipe, { title: 'Leek tart' })).toStrictEqual({ ...recipe, title: 'Leek tart' })
    })

    it('should replace a list whole and merge an object member by member', () => {
      expect.assertions(1)

      expect(applyMergePatch(recipe, { steps: [{ instruction: 'Bake.' }], timing: { cook: 'PT40M' } })).toStrictEqual({
        ...recipe,
        steps: [{ instruction: 'Bake.' }],
        timing: { cook: 'PT40M', prep: 'PT10M' },
      })
    })

    it('should set to null a member the patch sets to null', () => {
      expect.assertions(1)


      expect(applyMergePatch(recipe, { description: null })).toStrictEqual({ ...recipe, description: null })
    })
  })

  describe(isAlreadyApplied, () => {
    it.for([
      { case: 'an empty patch', expected: true, patch: {} },
      { case: 'a patch of the current values', expected: true, patch: { steps: recipe.steps, title: 'Tart' } },
      { case: 'a patch of another value', expected: false, patch: { title: 'Leek tart' } },
      { case: 'a list in another order', expected: false, patch: { steps: recipe.steps.toReversed() } },
    ])('should tell whether $case changes nothing: $expected', ({ expected, patch }) => {
      expect.assertions(1)

      expect(isAlreadyApplied(recipe, patch)).toBe(expected)
    })
  })
})
