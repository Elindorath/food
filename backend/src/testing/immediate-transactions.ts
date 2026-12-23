import { vi } from 'vitest'

import type { Transactions } from '../database/transactions.ts'

// Runs the work in no transaction: `Transactions` has its own tests.
const createImmediateTransactions = () => {
  return {
    read: vi.fn<Transactions['read']>(async (work) => {
      return work()
    }),
    write: vi.fn<Transactions['write']>(async (_principal, work) => {
      return work()
    }),
  }
}

export { createImmediateTransactions }
