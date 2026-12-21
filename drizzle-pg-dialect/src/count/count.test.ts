import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { desc } from '../asc-desc/asc-desc.ts'
import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { and } from '../logical/logical.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { count } from './count.ts'

describe(count, () => {
  describe('rendered SQL', () => {
    it.for([
      { name: 'count(*)', expression: count(), parameters: [], text: 'count(*)' },
      {
        name: 'count(expression)',
        expression: count(recipe.authorId),
        parameters: [],
        text: 'count("recipe"."author_id")',
      },
      {
        name: 'count(DISTINCT expression)',
        expression: count(distinct(recipe.authorId)),
        parameters: [],
        text: 'count(distinct "recipe"."author_id")',
      },
      {
        name: 'count(DISTINCT row)',
        expression: count(distinct(sql`(${recipe.authorId}, ${recipe.title})`)),
        parameters: [],
        text: 'count(distinct ("recipe"."author_id", "recipe"."title"))',
      },
      {
        name: 'FILTER',
        expression: count().filter(eq(recipe.authorId, 3)),
        parameters: [3],
        text: 'count(*) filter (where "recipe"."author_id" = $1)',
      },
      {
        name: 'no FILTER for an empty and()',
        expression: count().filter(and()),
        parameters: [],
        text: 'count(*)',
      },
      {
        name: 'FILTER on DISTINCT',
        expression: count(distinct(recipe.id)).filter(isNull(recipe.deletedAt)),
        parameters: [],
        text: 'count(distinct "recipe"."id") filter (where "recipe"."deleted_at" is null)',
      },
      {
        name: 'OVER ()',
        expression: count().over(),
        parameters: [],
        text: 'count(*) over ()',
      },
      {
        name: 'OVER window_name',
        expression: count().over('w'),
        parameters: [],
        text: 'count(*) over "w"',
      },
      {
        name: 'OVER (existing_window_name ...)',
        expression: count().over('w', (w) => {
          return w.orderBy(recipe.id)
        }),
        parameters: [],
        text: 'count(*) over ("w" order by "recipe"."id")',
      },
      {
        name: 'FILTER then OVER (PARTITION BY ... ORDER BY ...)',
        expression: count(recipe.id)
          .filter(eq(recipe.authorId, 3))
          .over((w) => {
            return w
              .partitionBy(recipe.authorId, recipe.mood)
              .orderBy(desc(recipe.createdAt), recipe.id)
          }),
        parameters: [3],
        text: 'count("recipe"."id") filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id", "recipe"."mood" order by "recipe"."created_at" desc, "recipe"."id")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should return a new expression for each clause', () => {
      const base = count(recipe.id)
      const clauses = [base.filter(eq(recipe.id, 1)), base.over()]

      expect(clauses).not.toContain(base)
      expect(render(base).text).toBe('count("recipe"."id")')
    })

    it('should be embeddable in other SQL', () => {
      expect(render(sql`${count()} + 1`).text).toBe('count(*) + 1')
    })
  })

  describe('result', () => {
    it('should decode the bigint strings returned by node-postgres as numbers', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['1', '7', '3', '42']])
        .select({
          aliased: count().as('aliased'),
          authors: count(distinct(recipe.authorId)).filter(
            isNull(recipe.deletedAt)
          ),
          running: count()
            .filter(isNull(recipe.deletedAt))
            .over((w) => {
              return w.orderBy(recipe.createdAt)
            }),
          total: count(),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ aliased: number; authors: number; running: number; total: number; }>>()

      expect(rows).toStrictEqual([
        { aliased: 1, authors: 7, running: 3, total: 42 },
      ])
    })
  })

  describe('typing', () => {
    it('should reject at compile time the clauses PostgreSQL forbids', () => {
      // DISTINCT isn't implemented for window functions
      expectTypeOf(count(distinct(recipe.id))).not.toHaveProperty('over')
      // A single FILTER clause
      expectTypeOf(count().filter(isNull(recipe.deletedAt))).not.toHaveProperty('filter')
      // FILTER comes before OVER
      expectTypeOf(count().over()).not.toHaveProperty('filter')
    })
  })
})
