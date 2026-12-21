import { drizzle } from 'drizzle-orm/node-postgres'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { add } from '../arithmetic/arithmetic.ts'
import { eq, ne } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { queryCondition } from '../query-condition/query-condition.ts'
import { databaseReturning, event, FakeClient, recipe } from '../test-utilities.ts'

import { conflictDoNothing, conflictUpdate, excluded, insertValues, updateSet } from './row-values.ts'


const database = databaseReturning([])

describe('rowValues', () => {
  describe(updateSet, () => {
    it('should set values and expressions', () => {
      const query = database
        .update(recipe)
        .set(updateSet(recipe, { authorId: add(recipe.authorId, 1), subtitle: null, title: lower(recipe.title) }))
        .where(queryCondition(eq(recipe.id, 2)))
        .toSQL()

      expect(query).toStrictEqual({
        params: [1, null, 2],
        sql: 'update "recipe" set "author_id" = ("recipe"."author_id" + $1), "title" = lower("recipe"."title"), "subtitle" = $2 where "recipe"."id" = $3',
      })
    })

    it('should only accept expressions of the type of their column', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2322 because a number isn't text
          return updateSet(recipe, { title: recipe.id })
        },
        () => {
        // @ts-expect-error: TS2322 because text isn't a number
          return updateSet(recipe, { authorId: lower(recipe.title) })
        },
        () => {
        // @ts-expect-error: TS2322 because a nullable expression in a NOT NULL column
          return updateSet(recipe, { title: lower(recipe.subtitle) })
        },
        () => {
        // @ts-expect-error: TS2322 because DISTINCT is only for aggregates
          return updateSet(recipe, { title: distinct(recipe.title) })
        },
        () => {
        // @ts-expect-error: TS2322 because Drizzle types values
          return updateSet(recipe, { title: 1 })
        },
      ]

      expect(invalidCalls).toHaveLength(5)
    })
  })

  describe(insertValues, () => {
    it('should insert a row', () => {
      const query = database
        .insert(event)
        .values(insertValues(event, { id: 1, startsAt: Temporal.Instant.from('2026-01-01T10:00:00Z') }))
        .toSQL()

      expect(query.params).toStrictEqual([1, '2026-01-01T10:00:00Z'])
    })

    it('should insert rows', () => {
      const titles = ['a', 'b']
      const rows = titles.map((title, index) => {
        return { id: index, createdAt: new Date(0), tags: [], title: lower(title) }
      })
      const query = database.insert(recipe).values(insertValues(recipe, rows)).toSQL()

      expect(query.sql).toContain('values ($1, default, lower($2), default, $3, default, default, default, $4, default), ($5,')
      expect(query.params).toStrictEqual([0, 'a', '1970-01-01T00:00:00.000Z', '{}', 1, 'b', '1970-01-01T00:00:00.000Z', '{}'])
    })

    it('should only accept expressions of the type of their column', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2322 because a number isn't text
          return insertValues(recipe, { id: 1, createdAt: new Date(0), tags: [], title: recipe.id })
        },
        () => {
          return insertValues(recipe, [
          // @ts-expect-error: TS2322 because text isn't a number
            { id: lower(recipe.title), createdAt: new Date(0), tags: [], title: 'a' },
          ])
        },
      ]

      expect(invalidCalls).toHaveLength(2)
    })
  })

  describe(conflictUpdate, () => {
    const tag = pgTable('tag', {
      id: integer().primaryKey(),
      slug: text().notNull().unique(),
      displayName: text().notNull(),
      usageCount: integer().notNull(),
    })
    const snakeCaseDatabase = drizzle({ casing: 'snake_case', client: new FakeClient(Promise.resolve([])) })
    const proposed = excluded(tag)

    it('should update the conflicting row from the proposed one', () => {
      const query = snakeCaseDatabase
        .insert(tag)
        .values(insertValues(tag, { displayName: 'Soup', id: 1, slug: 'soup', usageCount: 1 }))
        .onConflictDoUpdate(
          conflictUpdate(tag, {
            set: { displayName: proposed.displayName, usageCount: add(tag.usageCount, proposed.usageCount) },
            setWhere: ne(tag.displayName, proposed.displayName),
            target: tag.slug,
          }),
        )
        .toSQL()

      expect(query.sql).toBe(
        'insert into "tag" ("id", "slug", "display_name", "usage_count") values ($1, $2, $3, $4) on conflict ("slug") do update set "display_name" = "excluded"."display_name", "usage_count" = ("tag"."usage_count" + "excluded"."usage_count") where "tag"."display_name" <> "excluded"."display_name"',
      )
    })

    it('should target several columns of a partial index', () => {
      const query = snakeCaseDatabase
        .insert(tag)
        .values(insertValues(tag, { displayName: 'Soup', id: 1, slug: 'soup', usageCount: 1 }))
        .onConflictDoUpdate(
          conflictUpdate(tag, {
            set: { usageCount: 1 },
            target: [tag.slug, tag.displayName],
            targetWhere: eq(tag.usageCount, 0),
          }),
        )
        .toSQL()

      expect(query.sql).toContain('on conflict ("slug","display_name") where "tag"."usage_count" = $5 do update set "usage_count" = $6')
      expect(query.params).toStrictEqual([1, 'soup', 'Soup', 1, 0, 1])
    })

    it('should only accept a target, conditions and values of the table', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2322 because a column of another table
          return conflictUpdate(tag, { set: { usageCount: 1 }, target: recipe.title })
        },
        () => {
        // @ts-expect-error: TS2322 because the proposed row isn't the table
          return conflictUpdate(tag, { set: { usageCount: 1 }, target: proposed.slug })
        },
        () => {
        // @ts-expect-error: TS2322 because an empty target
          return conflictUpdate(tag, { set: { usageCount: 1 }, target: [] })
        },
        () => {
        // @ts-expect-error: TS2322 because a number isn't a condition
          return conflictUpdate(tag, { set: { usageCount: 1 }, setWhere: add(tag.usageCount, 1), target: tag.slug })
        },
        () => {
        // @ts-expect-error: TS2322 because text isn't a number
          return conflictUpdate(tag, { set: { usageCount: proposed.slug }, target: tag.slug })
        },
      ]

      expect(invalidCalls).toHaveLength(5)
    })
  })

  describe(conflictDoNothing, () => {
    it('should skip a conflict on columns of a partial index', () => {
      const query = database
        .insert(recipe)
        .values(insertValues(recipe, { id: 1, createdAt: new Date(0), tags: [], title: 'a' }))
        .onConflictDoNothing(conflictDoNothing(recipe, { target: [recipe.title, recipe.authorId], where: eq(recipe.price, '0') }))
        .toSQL()

      expect(query.sql).toContain('on conflict ("title","author_id") where "recipe"."price" = $')
      expect(query.sql).toMatch(/do nothing$/u)
    })

    it('should only accept a target and a condition of the table', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2322 because a column of another table
          return conflictDoNothing(recipe, { target: event.id })
        },
        () => {
        // @ts-expect-error: TS2322 because an empty target
          return conflictDoNothing(recipe, { target: [] })
        },
        () => {
        // @ts-expect-error: TS2345 because a condition needs a target
          return conflictDoNothing(recipe, { where: eq(recipe.id, 1) })
        },
        () => {
        // @ts-expect-error: TS2322 because text isn't a condition
          return conflictDoNothing(recipe, { target: recipe.id, where: lower(recipe.title) })
        },
      ]

      expect(invalidCalls).toHaveLength(4)
    })
  })
})
