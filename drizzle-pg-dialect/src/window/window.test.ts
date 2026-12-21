import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { desc } from '../asc-desc/asc-desc.ts'
import { recipe, render } from '../test-utilities.ts'

import {
  createOver,
  currentRow,
  following,
  overClause,
  preceding,
  unboundedFollowing,
  unboundedPreceding,
} from './window.ts'

describe('window', () => {
  describe('over clause', () => {
    it.for([
      { name: 'OVER ()', expression: overClause(), parameters: [], text: 'over ()' },
      {
        name: 'OVER () for an empty definition',
        expression: overClause((w) => {
          return w
        }),
        parameters: [],
        text: 'over ()',
      },
      {
        name: 'OVER window_name',
        expression: overClause('w'),
        parameters: [],
        text: 'over "w"',
      },
      {
        name: 'OVER window_name with an escaped identifier',
        expression: overClause('my "window"'),
        parameters: [],
        text: 'over "my ""window"""',
      },
      {
        name: 'OVER (window_name)',
        expression: overClause('w', (w) => {
          return w
        }),
        parameters: [],
        text: 'over ("w")',
      },
      {
        name: 'OVER (window_name ORDER BY ...)',
        expression: overClause('w', (w) => {
          return w.orderBy(recipe.id)
        }),
        parameters: [],
        text: 'over ("w" order by "recipe"."id")',
      },
      {
        name: 'OVER (window_name GROUPS ...) without ORDER BY',
        expression: overClause('w', (w) => {
          return w.groups(currentRow)
        }),
        parameters: [],
        text: 'over ("w" groups current row)',
      },
      {
        name: 'OVER (window_name RANGE offset) without ORDER BY',
        expression: overClause('w', (w) => {
          return w.range(preceding(1))
        }),
        parameters: [],
        text: 'over ("w" range 1 preceding)',
      },
      {
        name: 'OVER (PARTITION BY ...)',
        expression: overClause((w) => {
          return w.partitionBy(recipe.authorId)
        }),
        parameters: [],
        text: 'over (partition by "recipe"."author_id")',
      },
      {
        name: 'OVER (ORDER BY ...)',
        expression: overClause((w) => {
          return w.orderBy(desc(recipe.createdAt))
        }),
        parameters: [],
        text: 'over (order by "recipe"."created_at" desc)',
      },
      {
        name: 'every clause, in SQL order',
        expression: overClause((w) => {
          return w
            .partitionBy(recipe.authorId, recipe.mood)
            .orderBy(desc(recipe.createdAt), recipe.id)
            .rowsBetween(preceding(2), currentRow)
            .excludeTies()
        }),
        parameters: [],
        text: 'over (partition by "recipe"."author_id", "recipe"."mood" order by "recipe"."created_at" desc, "recipe"."id" rows between 2 preceding and current row exclude ties)',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should return a new window for each clause', () => {
      const expression = overClause((w) => {
        const partitioned = w.partitionBy(recipe.authorId)

        partitioned.orderBy(recipe.id)
        partitioned.rows(currentRow)

        return partitioned
      })

      expect(render(expression).text).toBe(
        'over (partition by "recipe"."author_id")'
      )
    })

    it('should pass the clause to the wrapper given to createOver', () => {
      const over = createOver((clause) => {
        return {
          sql: sql`row_number() ${clause}`,
        }
      })

      expect(render(over('w').sql).text).toBe('row_number() over "w"')
    })
  })

  describe('typing', () => {
    it('should reject at compile time the clauses PostgreSQL forbids', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because the definition must return the window
          overClause(() => {
            return 'rows current row'
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2555 because PARTITION BY needs an expression
            return w.partitionBy()
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2555 because ORDER BY needs an expression
            return w.orderBy()
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because RANGE offsets need ORDER BY
            return w.range(preceding(1))
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because RANGE offsets need a single ORDER BY expression
            return w.orderBy(recipe.id, recipe.title).range(preceding(1))
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame can't start at UNBOUNDED FOLLOWING
            return w.rows(unboundedFollowing)
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame can't start at UNBOUNDED FOLLOWING
            return w.rowsBetween(unboundedFollowing, unboundedFollowing)
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame can't end at UNBOUNDED PRECEDING
            return w.rowsBetween(unboundedPreceding, unboundedPreceding)
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame can't end before its start
            return w.rowsBetween(currentRow, preceding(1))
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame can't end before its start
            return w.rowsBetween(following(1), currentRow)
          })
        },
        () => {
          return overClause((w) => {
            // @ts-expect-error: TS2345 because a frame starting after the current row needs an explicit end
            return w.rows(following(1))
          })
        },
      ]

      overClause('w', (w) => {
        // The existing window sets the partition
        expectTypeOf(w).not.toHaveProperty('partitionBy')

        return w
      })
      overClause((w) => {
        // PARTITION BY comes before ORDER BY
        expectTypeOf(w.orderBy(recipe.id)).not.toHaveProperty('partitionBy')
        // A single ORDER BY clause
        expectTypeOf(w.orderBy(recipe.id)).not.toHaveProperty('orderBy')
        // ORDER BY comes before the frame
        expectTypeOf(w.rows(currentRow)).not.toHaveProperty('orderBy')
        // A single frame clause
        expectTypeOf(w.rows(currentRow)).not.toHaveProperty('rows')
        // GROUPS needs ORDER BY
        expectTypeOf(w).not.toHaveProperty('groups')
        // EXCLUDE needs a frame
        expectTypeOf(w.orderBy(recipe.id)).not.toHaveProperty('excludeTies')
        // A single EXCLUDE clause
        expectTypeOf(w.rows(currentRow).excludeTies()).not.toHaveProperty('excludeGroup')

        return w
      })

      expect(invalidCalls).toHaveLength(11)
    })
  })
})
