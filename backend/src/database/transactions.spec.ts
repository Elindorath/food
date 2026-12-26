import { describe, expect, it, vi } from 'vitest'

import { compileService } from '../testing/compile-service.ts'
import { createRecordingDatabase } from '../testing/recording-database.ts'

import { DrizzleService } from './drizzle.service.ts'
import { Transactions } from './transactions.ts'

const PRINCIPAL = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-000000000001' }

const createTransactions = async () => {
  const { database, queries } = createRecordingDatabase()
  const transactions = await compileService(Transactions, [{ provide: DrizzleService, useValue: { database } }])

  return { queries, transactions }
}

describe(Transactions, () => {
  it('should set the author and the trace before any other statement', async () => {
    expect.assertions(2)

    const { queries, transactions } = await createTransactions()

    await transactions.write(PRINCIPAL, async () => {
      await transactions.current.execute('select 1')
    })

    expect(queries.map((query) => {
      return query.text
    })).toStrictEqual([
      'begin',
      "select set_config('app.user_id', $1, true), set_config('app.trace_id', $2, true)",
      'select 1',
      'commit',
    ])
    expect(queries[1]?.values).toStrictEqual([PRINCIPAL.userId, ''])
  })

  it('should set no author when nobody is signed in', async () => {
    expect.assertions(1)

    const { queries, transactions } = await createTransactions()

    await transactions.write(undefined, async () => {
      await transactions.current.execute('select 1')
    })

    expect(queries[1]?.values).toStrictEqual(['', ''])
  })

  it('should join the open transaction', async () => {
    expect.assertions(2)

    const { queries, transactions } = await createTransactions()

    await transactions.write(PRINCIPAL, async () => {
      await transactions.write(PRINCIPAL, async () => {
        await transactions.current.execute('select 1')
      })
    })

    expect(queries.filter((query) => {
      return query.text === 'begin'
    })).toHaveLength(1)
    expect(queries.filter((query) => {
      return query.text.includes('set_config')
    })).toHaveLength(1)
  })

  it('should roll back when the work fails', async () => {
    expect.assertions(2)

    const { queries, transactions } = await createTransactions()
    const failure = new Error('failure')

    await expect(transactions.write(PRINCIPAL, vi.fn<() => Promise<never>>().mockRejectedValue(failure))).rejects.toBe(failure)
    expect(queries.at(-1)?.text).toBe('rollback')
  })

  it('should read from one read-only snapshot, without settings', async () => {
    expect.assertions(1)

    const { queries, transactions } = await createTransactions()

    await transactions.read(async () => {
      await transactions.read(async () => {
        await transactions.current.execute('select 1')
      })
    })

    expect(queries.map((query) => {
      return query.text
    })).toStrictEqual(['begin isolation level repeatable read read only', 'select 1', 'commit'])
  })

  it('should refuse a write outside a transaction', async () => {
    expect.assertions(1)

    const { transactions } = await createTransactions()

    expect(() => {
      return transactions.current
    }).toThrow('No open transaction')
  })
})
