import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { databaseReturning, recipe, render } from '../test-utilities.ts'
import { unaccent } from '../unaccent/unaccent.ts'

import { wordSimilar, wordSimilarity } from './word-similarity.ts'

describe(wordSimilarity, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a string in a column',
        expression: wordSimilarity('carbo', recipe.title),
        parameters: ['carbo'],
        text: 'word_similarity($1, "recipe"."title")',
      },
      {
        name: 'unaccented operands',
        expression: wordSimilarity(unaccent('Café'), unaccent(recipe.title)),
        parameters: ['Café'],
        text: 'word_similarity(unaccent($1), unaccent("recipe"."title"))',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type a number, null with a nullable operand', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null, 0.75]])
        .select({
          subtitle: wordSimilarity('carbo', recipe.subtitle),
          title: wordSimilarity('carbo', recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: number | null; title: number; }>>()

      expect(rows).toStrictEqual([{ subtitle: null, title: 0.75 }])
    })
  })

  describe('typing', () => {
    it('should only accept text', () => {
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because integers aren't text
          return wordSimilarity('carbo', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return wordSimilarity(sql<number>`1`, recipe.title)
        },
      ]

      expect(invalidCalls).toHaveLength(2)
    })
  })

  describe(wordSimilar, () => {
    describe('rendered SQL', () => {
      it('should render the operator, the text first', () => {
        expect(render(wordSimilar(unaccent('carbo'), unaccent(recipe.title)))).toStrictEqual({
          parameters: ['carbo'],
          text: '(unaccent($1) <% unaccent("recipe"."title"))',
        })
      })
    })

    describe('result', () => {
      it('should type a boolean, null with a nullable operand', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([[null, true]])
          .select({
            subtitle: wordSimilar('carbo', recipe.subtitle),
            title: wordSimilar('carbo', recipe.title),
          })
          .from(recipe)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: boolean | null; title: boolean; }>>()

        expect(rows).toStrictEqual([{ subtitle: null, title: true }])
      })
    })
  })
})
