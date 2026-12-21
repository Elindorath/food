import { Buffer } from 'node:buffer'

import { sql } from 'drizzle-orm'
import { customType, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { stringAgg } from './string-agg.ts'

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const bytea = customType<{ data: Buffer; driverData: Buffer; }>({
  dataType: () => {
    return 'bytea'
  },
})

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const byteArray = customType<{ data: Uint8Array; driverData: Buffer; }>({
  dataType: () => {
    return 'bytea'
  },
  fromDriver: (value) => {
    return new Uint8Array(value)
  },
})

const file = pgTable('file', {
  id: integer().primaryKey(),
  chunk: bytea().notNull(),
  bytes: byteArray(),
})

describe(stringAgg, () => {
  describe(stringAgg, () => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'string_agg(expression, delimiter)',
          expression: stringAgg(recipe.title, ', '),
          parameters: [', '],
          text: 'string_agg("recipe"."title", $1)',
        },
        {
          name: 'string_agg(expression, SQL delimiter)',
          expression: stringAgg(recipe.title, sql`chr(10)`),
          parameters: [],
          text: 'string_agg("recipe"."title", chr(10))',
        },
        {
          name: 'string_agg(DISTINCT expression, delimiter ORDER BY ...)',
          expression: stringAgg(distinct(recipe.title), ', ').orderBy(
            recipe.title
          ),
          parameters: [', '],
          text: 'string_agg(distinct "recipe"."title", $1 order by "recipe"."title")',
        },
        {
          name: 'parameters in SQL order',
          expression: stringAgg(recipe.title, ', ')
            .orderBy(recipe.id)
            .filter(eq(recipe.authorId, 3)),
          parameters: [', ', 3],
          text: 'string_agg("recipe"."title", $1 order by "recipe"."id") filter (where "recipe"."author_id" = $2)',
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })
    })

    describe('result', () => {
      it('should return the text as is, or null', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([[null, 'Soup, Salad']])
          .select({
            subtitles: stringAgg(recipe.subtitle, ', ').over(),
            titles: stringAgg(recipe.title, ', '),
          })
          .from(recipe)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitles: string | null; titles: string | null; }>>()

        expect(rows).toStrictEqual([{ subtitles: null, titles: 'Soup, Salad' }])
      })

      it('should return the text of a custom column as is', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([['Europe/Paris, UTC']])
          .select({ timeZones: stringAgg(event.timeZone, ', ') })
          .from(event)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ timeZones: string | null; }>>()

        expect(rows).toStrictEqual([{ timeZones: 'Europe/Paris, UTC' }])
      })
    })

    describe('typing', () => {
      it('should only accept text expressions', () => {
        const textExpressions = [
          stringAgg(recipe.title, ', '),
          stringAgg(recipe.subtitle, ', '),
          stringAgg(distinct(recipe.title), ', '),
          stringAgg(sql<string>`${recipe.mood}::text`, ', '),
          stringAgg(sql`${recipe.id}::text`, ', '),
          stringAgg(event.timeZone, ', '),
        ]
        // Never called: `yarn type-check` fails if one of them compiles.
        /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2769 because integer isn't text
            stringAgg(recipe.authorId, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because timestamp isn't text
            stringAgg(recipe.createdAt, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because text[] isn't text
            stringAgg(recipe.tags, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because enums need a cast
            stringAgg(recipe.mood, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because integer isn't text
            stringAgg(distinct(recipe.authorId), ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because number isn't text
            stringAgg(sql<number>`${recipe.id}`, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because instants aren't text
            stringAgg(event.startsAt, ', ')
          },
        ]
        /* eslint-enable */

        // DISTINCT isn't implemented for window functions
        expectTypeOf(stringAgg(distinct(recipe.title), ', ')).not.toHaveProperty('over')

        expect(textExpressions).toHaveLength(6)
        expect(invalidCalls).toHaveLength(7)
      })
    })
  })

  describe('stringAgg for bytea', () => {
    const separator = Buffer.from([0])

    describe('rendered SQL', () => {
      it.for([
        {
          name: 'string_agg(expression, delimiter)',
          expression: stringAgg(file.chunk, separator),
          parameters: [separator],
          text: 'string_agg("file"."chunk", $1)',
        },
        {
          name: 'string_agg(expression, SQL delimiter)',
          expression: stringAgg(file.chunk, sql`'\\x00'::bytea`),
          parameters: [],
          text: `string_agg("file"."chunk", '\\x00'::bytea)`,
        },
        {
          name: 'string_agg(DISTINCT expression, delimiter ORDER BY ...)',
          expression: stringAgg(distinct(file.chunk), separator).orderBy(
            file.chunk
          ),
          parameters: [separator],
          text: 'string_agg(distinct "file"."chunk", $1 order by "file"."chunk")',
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })
    })

    describe('result', () => {
      it('should decode and type the bytes as the column does, or null', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([
          [Buffer.from('cd'), Buffer.from('ab'), null, Buffer.from('ef')],
        ])
          .select({
            bytes: stringAgg(file.bytes, Buffer.alloc(0)).over(),
            chunks: stringAgg(file.chunk, Buffer.alloc(0)).orderBy(file.id),
            none: stringAgg(file.chunk, Buffer.alloc(0)).filter(eq(file.id, 0)),
            typedSql: stringAgg(sql<Buffer>`${file.chunk}`, Buffer.alloc(0)),
          })
          .from(file)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
          bytes: Uint8Array | null;
          chunks: Buffer | null;
          none: Buffer | null;
          typedSql: Buffer | null;
        }>>()

        expect(rows).toStrictEqual([
          {
            bytes: new Uint8Array(Buffer.from('cd')),
            chunks: Buffer.from('ab'),
            none: null,
            typedSql: Buffer.from('ef'),
          },
        ])
      })
    })

    describe('typing', () => {
      it('should pair bytea expressions with bytea delimiters', () => {
        const binaryExpressions = [
          stringAgg(file.chunk, separator),
          stringAgg(file.bytes, separator),
          stringAgg(distinct(file.chunk), separator),
          stringAgg(sql<Buffer>`${file.chunk}`, separator),
        ]
        // Never called: `yarn type-check` fails if one of them compiles.
        /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2769 because a text delimiter for bytea
            stringAgg(file.chunk, ', ')
          },
          () => {
          // @ts-expect-error: TS2769 because a bytea delimiter for text
            stringAgg(recipe.title, separator)
          },
        ]
        /* eslint-enable */

        // DISTINCT isn't implemented for window functions
        expectTypeOf(stringAgg(distinct(file.chunk), separator)).not.toHaveProperty('over')

        expect(binaryExpressions).toHaveLength(4)
        expect(invalidCalls).toHaveLength(2)
      })
    })
  })
})
