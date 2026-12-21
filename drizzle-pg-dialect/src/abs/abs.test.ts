import { sql } from 'drizzle-orm'
import { bigint, customType, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { abs } from './abs.ts'

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const cents = customType<{ data: bigint; driverData: string; }>({
  fromDriver: BigInt,
  dataType: () => {
    return 'bigint'
  },
})

const account = pgTable('account', {
  id: integer().primaryKey(),
  balance: bigint({ mode: 'bigint' }).notNull(),
  overdraft: cents(),
})

describe(abs, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'abs(column)',
        expression: abs(recipe.authorId),
        parameters: [],
        text: 'abs("recipe"."author_id")',
      },
      {
        name: 'abs(expression)',
        expression: abs(sql<number>`${recipe.authorId} - ${3}`),
        parameters: [3],
        text: 'abs("recipe"."author_id" - $1)',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode and type the value as the expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [3, '9007199254740993', '5', null, '42', '1.50', 2],
      ])
        .select({
          authorId: abs(recipe.authorId),
          balance: abs(account.balance),
          mapped: abs(sql`${account.id} - 3`.mapWith(Number)),
          none: abs(recipe.authorId),
          overdraft: abs(account.overdraft),
          price: abs(recipe.price),
          typedSql: abs(sql<number>`${account.id} - 3`),
        })
        .from(account)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorId: number | null;
        balance: bigint;
        mapped: number;
        none: number | null;
        overdraft: bigint | null;
        price: string | null;
        typedSql: number;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: 3,
          balance: 9_007_199_254_740_993n,
          mapped: 5,
          none: null,
          overdraft: 42n,
          price: '1.50',
          typedSql: 2,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept numbers', () => {
      const numericExpressions = [
        abs(recipe.authorId),
        abs(recipe.price),
        abs(account.balance),
        abs(account.overdraft),
        abs(sql<number>`${recipe.id} - 3`),
        abs(sql`${recipe.id} - 3`),
        abs(event.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text has no absolute value
          return abs(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because timestamps have no absolute value
          return abs(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because intervals have no absolute value
          return abs(event.length)
        },
        () => {
          // @ts-expect-error: TS2345 because custom columns of strings have no absolute value
          return abs(event.timeZone)
        },
        () => {
          // @ts-expect-error: TS2345 because dates have no absolute value
          return abs(sql<Date>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return abs(distinct(recipe.authorId))
        },
      ]

      expect(numericExpressions).toHaveLength(7)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
