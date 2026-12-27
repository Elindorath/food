import { sql } from 'drizzle-orm'
import { bigint, bit, boolean, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { bitAnd } from '../bit-and-or/bit-and-or.ts'
import { ne } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { bitwiseAnd } from './bitwise-and.ts'

const member = pgTable('member', {
  id: integer().primaryKey(),
  permissions: integer().notNull(),
  granted: integer(),
  quota: bigint({ mode: 'bigint' }).notNull(),
  flags: bit({ dimensions: 4 }).notNull(),
  active: boolean(),
})

describe(bitwiseAnd, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a value',
        expression: bitwiseAnd(member.permissions, 4),
        parameters: [4],
        text: '("member"."permissions" & $1)',
      },
      {
        name: 'an expression',
        expression: bitwiseAnd(member.permissions, member.granted),
        parameters: [],
        text: '("member"."permissions" & "member"."granted")',
      },
      {
        name: 'an aggregate, in a comparison',
        expression: ne(bitwiseAnd(bitAnd(member.permissions), 4), 0),
        parameters: [4, 0],
        text: '(bit_and("member"."permissions") & $1) <> $2',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode values as the left operand, nullable when an operand is', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['0010', null, null, 4, '9007199254740993'],
      ])
        .select({
          flags: bitwiseAnd(member.flags, '0110'),
          nullableLeft: bitwiseAnd(member.granted, 4),
          nullableRight: bitwiseAnd(member.permissions, member.granted),
          permissions: bitwiseAnd(member.permissions, 4),
          quota: bitwiseAnd(member.quota, 9_007_199_254_740_993n),
        })
        .from(member)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        flags: string;
        nullableLeft: number | null;
        nullableRight: number | null;
        permissions: number;
        quota: bigint;
      }>>()

      expect(rows).toStrictEqual([
        {
          flags: '0010',
          nullableLeft: null,
          nullableRight: null,
          permissions: 4,
          quota: 9_007_199_254_740_993n,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept two integers or two bit strings', () => {
      const validExpressions = [
        bitwiseAnd(member.permissions, member.id),
        bitwiseAnd(member.permissions, sql`4`),
        bitwiseAnd(sql<number>`${member.permissions} | 1`, 4),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because numeric has no bitwise operator
          return bitwiseAnd(recipe.price, '4')
        },
        () => {
          // @ts-expect-error: TS2345 because text has no bitwise operator
          return bitwiseAnd(recipe.title, '4')
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have and()
          return bitwiseAnd(member.active, true)
        },
        () => {
          // @ts-expect-error: TS2345 because a bit string isn't an integer
          return bitwiseAnd(member.permissions, member.flags)
        },
        () => {
          // @ts-expect-error: TS2345 because the result would always be NULL
          return bitwiseAnd(member.permissions, null)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return bitwiseAnd(distinct(member.permissions), 4)
        },
      ]

      expect(validExpressions).toHaveLength(3)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
