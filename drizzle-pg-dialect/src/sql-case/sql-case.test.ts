import { sql } from 'drizzle-orm'
import { boolean, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { gt } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNotNull, isNull } from '../is-null/is-null.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { sqlCase } from './sql-case.ts'

const task = pgTable('task', {
  id: integer().primaryKey(),
  done: boolean(),
  priority: integer().notNull(),
})

describe(sqlCase, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'one condition',
        expression: sqlCase().when(task.done).then(task.priority),
        parameters: [],
        text: 'case when "task"."done" then "task"."priority" end',
      },
      {
        name: 'conditions and ELSE',
        expression: sqlCase()
          .when(task.done)
          .then(sql`'done'`)
          .when(gt(task.priority, 3))
          .then(sql`'urgent'`)
          .else(sql`'todo'`),
        parameters: [3],
        text: `case when "task"."done" then 'done' when "task"."priority" > $1 then 'urgent' else 'todo' end`,
      },
      {
        name: 'an operand and values',
        expression: sqlCase(recipe.mood)
          .when('happy')
          .then(sql`'Happy'`)
          .when('sad')
          .then(sql`'Sad'`),
        parameters: ['happy', 'sad'],
        text: `case "recipe"."mood" when $1 then 'Happy' when $2 then 'Sad' end`,
      },
      {
        name: 'an operand, an SQL value and ELSE',
        expression: sqlCase(task.priority)
          .when(recipe.authorId)
          .then(sql`'own'`)
          .else(sql`'other'`),
        parameters: [],
        text: `case "task"."priority" when "recipe"."author_id" then 'own' else 'other' end`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should encode values as the operand column encodes them', () => {
      const expression = sqlCase(event.day)
        .when(Temporal.PlainDate.from('2024-01-02'))
        .then(sql`'new year'`)

      expect(render(expression).parameters).toStrictEqual(['2024-01-02'])
    })

    it('should leave the expression a branch is added to unchanged', () => {
      const done = sqlCase().when(task.done).then(sql`'done'`)
      const urgent = done.when(gt(task.priority, 3)).then(sql`'urgent'`)
      const todo = done.else(sql`'todo'`)

      expect(render(done).text).toBe(`case when "task"."done" then 'done' end`)
      expect(render(urgent).text).toBe(
        `case when "task"."done" then 'done' when "task"."priority" > $1 then 'urgent' end`
      )
      expect(render(todo).text).toBe(
        `case when "task"."done" then 'done' else 'todo' end`
      )
    })
  })

  describe('result', () => {
    it('should decode values as the first result and type them as the union of results', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['2024-01-02', '2024-01-01 10:00:00', 'high', 'Sad', null, null],
      ])
        .select({
          day: sqlCase().when(isNotNull(event.day)).then(event.day),
          lastChange: sqlCase()
            .when(isNull(recipe.deletedAt))
            .then(recipe.createdAt)
            .else(recipe.deletedAt),
          level: sqlCase()
            .when(gt(task.priority, 3))
            .then(sql<'high'>`'high'`)
            .when(gt(task.priority, 1))
            .then(sql<'medium'>`'medium'`)
            .else(sql<'low'>`'low'`),
          mood: sqlCase(recipe.mood)
            .when('happy')
            .then(sql<'Happy'>`'Happy'`)
            .when('sad')
            .then(sql<'Sad'>`'Sad'`),
          priority: sqlCase().when(task.done).then(task.priority),
          title: sqlCase(task.done)
            .when(true)
            .then(recipe.title)
            .else(recipe.subtitle),
        })
        .from(task)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        day: Temporal.PlainDate | null;
        lastChange: Date | null;
        level: 'high' | 'low' | 'medium';
        mood: 'Happy' | 'Sad' | null;
        priority: number | null;
        title: string | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          day: Temporal.PlainDate.from('2024-01-02'),
          lastChange: new Date('2024-01-01T10:00:00Z'),
          level: 'high',
          mood: 'Sad',
          priority: null,
          title: null,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept boolean conditions without operand', () => {
      const validExpressions = [
        sqlCase().when(task.done).then(task.priority),
        sqlCase().when(gt(task.priority, 3)).then(task.priority),
        sqlCase().when(sql<boolean>`true`).then(task.priority),
        sqlCase().when(sql`true`).then(task.priority),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because conditions are booleans
          sqlCase().when(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because conditions are booleans
          sqlCase().when(sql<number>`1`)
        },
        () => {
          // @ts-expect-error: TS2345 because conditions are booleans
          return sqlCase().when(task.done).then(task.priority).when(task.priority)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          sqlCase().when(distinct(task.done))
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(4)
    })

    it('should only accept values of the operand type with an operand', () => {
      const validExpressions = [
        sqlCase(recipe.mood).when('happy').then(task.priority),
        sqlCase(task.priority).when(3).then(task.priority),
        sqlCase(task.priority).when(recipe.authorId).then(task.priority),
        sqlCase(event.day)
          .when(Temporal.PlainDate.from('2024-01-02'))
          .then(task.priority),
        sqlCase(sql`${task.priority} % 2`).when(0).then(task.priority),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because the value isn't one of the enum
          sqlCase(recipe.mood).when('angry')
        },
        () => {
          // @ts-expect-error: TS2345 because the value isn't a number
          sqlCase(task.priority).when('3')
        },
        () => {
          // @ts-expect-error: TS2345 because NULL never equals the operand
          sqlCase(recipe.authorId).when(null)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          sqlCase(distinct(task.priority)).when(3)
        },
      ]

      expect(validExpressions).toHaveLength(5)
      expect(invalidCalls).toHaveLength(4)
    })

    it('should only accept results outside distinct(), and end with ELSE', () => {
      const expression = sqlCase().when(task.done).then(task.priority)
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return sqlCase().when(task.done).then(distinct(task.priority))
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          expression.else(distinct(task.priority))
        },
      ]

      // A WHEN needs its THEN
      expectTypeOf(sqlCase().when(task.done)).not.toHaveProperty('else')
      // ELSE ends the expression
      expectTypeOf(expression.else(task.priority)).not.toHaveProperty('when')

      expect(invalidCalls).toHaveLength(2)
    })
  })
})
