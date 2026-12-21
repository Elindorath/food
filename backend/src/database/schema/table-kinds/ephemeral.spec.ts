import { drizzle } from 'drizzle-orm/node-postgres'
import { getTableConfig, text } from 'drizzle-orm/pg-core'
import { databaseReturning } from 'drizzle-pg-dialect/test-utilities'
import { describe, expect, it, vi } from 'vitest'

import { FakeClient } from '../../../testing/fake-client.ts'

import { countExpiredPendingRows, deleteExpiredBatch, pgEphemeralTable, purgeExpiredRows } from './ephemeral.ts'


const outbox = pgEphemeralTable(
  'outbox',
  { topic: text('topic').notNull() },
  { lifetime: Temporal.Duration.from({ days: 7 }), queue: true },
)

const session = pgEphemeralTable(
  'session',
  { token: text('token').notNull() },
  { lifetime: Temporal.Duration.from({ days: 30 }), queue: false },
)

// Each query returns the next batch of `batches`, as many rows as its number.
function databaseDeleting(batches: number[]) {
  const query = vi.fn<(sql: string) => Promise<number[][]>>().mockResolvedValue([])

  for (const size of batches) {
    query.mockResolvedValueOnce(Array.from({ length: size }, (_, id) => {
      return [id]
    }))
  }

  return { database: drizzle({ client: new FakeClient(query) }), query }
}

describe('ephemeral', () => {
  describe(pgEphemeralTable, () => {
    it('should add the lease columns to a queue', () => {
      expect(getTableConfig(outbox).columns.map((column) => {
        return column.name
      })).toStrictEqual([
        'id',
        'created_at',
        'expires_at',
        'processed_at',
        'locked_until',
        'trace_id',
        'topic',
      ])
    })

    it('should index the purge and the rows to process', () => {
      expect(
        getTableConfig(outbox).indexes.map((index) => {
          return {
            name: index.config.name,
            columns: index.config.columns.map((column) => {
              return 'name' in column ? column.name : undefined
            }),
            partial: index.config.where !== undefined,
          }
        }),
      ).toStrictEqual([
        { name: 'ix_outbox_expires_at', columns: ['expires_at'], partial: true },
        { name: 'ix_outbox_pending', columns: ['created_at'], partial: true },
      ])
    })

    it('should index every expiring row outside a queue', () => {
      expect(getTableConfig(session).indexes.map((index) => {
        return index.config.where === undefined
      })).toStrictEqual([true])
    })
  })

  describe(deleteExpiredBatch, () => {
    it('should delete the oldest processed rows of a queue past their expiry', () => {
      expect(deleteExpiredBatch(databaseReturning([]), outbox, 100).toSQL()).toStrictEqual({
        params: [100],
        sql: 'delete from "outbox" where "outbox"."id" = any(select "id" from "outbox" where ("outbox"."expires_at" < now() and "outbox"."processed_at" is not null) order by "outbox"."expires_at" limit $1 for update skip locked) returning "id"',
      })
    })

    it('should delete every expired row outside a queue', () => {
      expect(deleteExpiredBatch(databaseReturning([]), session, 100).toSQL()).toStrictEqual({
        params: [100],
        sql: 'delete from "session" where "session"."id" = any(select "id" from "session" where "session"."expires_at" < now() order by "session"."expires_at" limit $1 for update skip locked) returning "id"',
      })
    })
  })

  describe(countExpiredPendingRows, () => {
    it('should count the queue rows past their expiry and still not processed', () => {
      expect(countExpiredPendingRows(databaseReturning([]), outbox).toSQL()).toStrictEqual({
        params: [],
        sql: 'select count(*) from "outbox" where ("outbox"."processed_at" is null and "outbox"."expires_at" < now())',
      })
    })
  })

  describe(purgeExpiredRows, () => {
    it('should delete batches until one is not full', async () => {
      expect.assertions(2)

      const { database, query } = databaseDeleting([2, 2, 1])

      await expect(purgeExpiredRows(database, outbox, 2)).resolves.toBe(5)
      expect(query).toHaveBeenCalledTimes(3)
    })

    it('should stop after an empty batch', async () => {
      expect.assertions(2)

      const { database, query } = databaseDeleting([2, 0])

      await expect(purgeExpiredRows(database, outbox, 2)).resolves.toBe(2)
      expect(query).toHaveBeenCalledTimes(2)
    })
  })
})
