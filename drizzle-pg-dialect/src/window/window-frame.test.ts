import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { recipe, render } from '../test-utilities.ts'

import {
  currentRow,
  following,
  overClause,
  preceding,
  unboundedFollowing,
  unboundedPreceding,
} from './window.ts'

describe('window', () => {
  describe('frame', () => {
    it.for([
      {
        expression: overClause((w) => {
          return w.rows(unboundedPreceding)
        }),
        frame: 'rows unbounded preceding',
      },
      {
        expression: overClause((w) => {
          return w.rows(currentRow)
        }),
        frame: 'rows current row',
      },
      {
        expression: overClause((w) => {
          return w.rows(preceding(3))
        }),
        frame: 'rows 3 preceding',
      },
      {
        expression: overClause((w) => {
          return w.rowsBetween(preceding(2), following(1))
        }),
        frame: 'rows between 2 preceding and 1 following',
      },
      {
        expression: overClause((w) => {
          return w.rowsBetween(currentRow, unboundedFollowing)
        }),
        frame: 'rows between current row and unbounded following',
      },
      {
        expression: overClause((w) => {
          return w.rowsBetween(following(1), following(3))
        }),
        frame: 'rows between 1 following and 3 following',
      },
      {
        expression: overClause((w) => {
          return w.rangeBetween(unboundedPreceding, currentRow)
        }),
        frame: 'range between unbounded preceding and current row',
      },
      {
        expression: overClause((w) => {
          return w
            .orderBy(recipe.id, recipe.title)
            .rangeBetween(currentRow, unboundedFollowing)
        }),
        frame:
          'order by "recipe"."id", "recipe"."title" range between current row and unbounded following',
      },
      {
        expression: overClause((w) => {
          return w
            .orderBy(recipe.createdAt)
            .rangeBetween(
              preceding(sql`interval '1 day'`),
              following(sql`interval '1 day'`)
            )
        }),
        frame:
          'order by "recipe"."created_at" range between interval \'1 day\' preceding and interval \'1 day\' following',
      },
      {
        expression: overClause((w) => {
          return w.orderBy(recipe.price).range(preceding(0.5))
        }),
        frame: 'order by "recipe"."price" range 0.5 preceding',
      },
      {
        expression: overClause((w) => {
          return w.orderBy(recipe.id).groups(currentRow)
        }),
        frame: 'order by "recipe"."id" groups current row',
      },
      {
        expression: overClause((w) => {
          return w
            .orderBy(recipe.id, recipe.title)
            .groupsBetween(preceding(1), following(1))
        }),
        frame:
          'order by "recipe"."id", "recipe"."title" groups between 1 preceding and 1 following',
      },
      {
        expression: overClause((w) => {
          return w.rows(currentRow).excludeCurrentRow()
        }),
        frame: 'rows current row exclude current row',
      },
      {
        expression: overClause((w) => {
          return w.rows(currentRow).excludeGroup()
        }),
        frame: 'rows current row exclude group',
      },
      {
        expression: overClause((w) => {
          return w.rows(currentRow).excludeTies()
        }),
        frame: 'rows current row exclude ties',
      },
      {
        expression: overClause((w) => {
          return w.rows(currentRow).excludeNoOthers()
        }),
        frame: 'rows current row exclude no others',
      },
    ])('should render $frame', ({ expression, frame }) => {
      expect(render(expression)).toStrictEqual({
        parameters: [],
        text: `over (${frame})`,
      })
    })
  })

  describe('frame offset', () => {
    it.for([
      { offset: 0, text: '0' },
      { offset: 5, text: '5' },
      { offset: 0.5, text: '0.5' },
    ])('should inline the number $offset', ({ offset, text }) => {
      expect(render(preceding(offset).sql)).toStrictEqual({
        parameters: [],
        text: `${text} preceding`,
      })
      expect(render(following(offset).sql)).toStrictEqual({
        parameters: [],
        text: `${text} following`,
      })
    })

    it('should keep the parameters of an SQL offset', () => {
      expect(render(preceding(sql`${7}`).sql)).toStrictEqual({
        parameters: [7],
        text: '$1 preceding',
      })
    })

    it.for([
      -1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ])('should reject the number %p', (offset) => {
      expect(() => {
        return preceding(offset)
      }).toThrow(RangeError)
      expect(() => {
        return following(offset)
      }).toThrow(RangeError)
    })
  })
})
