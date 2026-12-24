import { ConfigService } from '@nestjs/config'
import { TransactionRollbackError } from 'drizzle-orm'
import { inject, it as baseIt } from 'vitest'

import type { DatabaseConfig } from '../config/database-config.ts'
import { DrizzleService } from '../database/drizzle.service.ts'

// A test whose `drizzleService` reads and writes in a transaction rolled back at its end.
const it = baseIt.extend<{ drizzleService: DrizzleService; }>({
  drizzleService: async ({}, use) => {
    const database: DatabaseConfig = { ...inject('database'), poolSize: 10, useTLS: false }
    const drizzleService = new DrizzleService(new ConfigService({ database }))

    try {
      await drizzleService.database.transaction(async (transaction) => {
        // `Transactions` opens a savepoint in it, without its isolation level or access mode.
        drizzleService.database = transaction
        await use(drizzleService)
        transaction.rollback()
      })
    } catch (error) {
      if (!(error instanceof TransactionRollbackError)) {
        throw new Error('The test transaction failed', { cause: error })
      }
    } finally {
      await drizzleService.onApplicationShutdown()
    }
  },
})

export { it }
