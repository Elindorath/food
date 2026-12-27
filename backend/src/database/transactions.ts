import { AsyncLocalStorage } from 'node:async_hooks'

import { Injectable } from '@nestjs/common'
import { trace } from '@opentelemetry/api'
import { sql } from 'drizzle-orm'

import type { SessionPrincipal } from '../auth/sessions.ts'

import { DrizzleService } from './drizzle.service.ts'

type Transaction = Parameters<Parameters<DrizzleService['database']['transaction']>[0]>[0]

@Injectable()
class Transactions {

  private readonly storage = new AsyncLocalStorage<Transaction>()

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Reads a document from one snapshot: its root and components belong to the same version. A nested call joins the open transaction.
  public async read<Result>(work: () => Promise<Result>) {
    if (this.storage.getStore() !== undefined) {
      return work()
    }

    return this.drizzleService.database.transaction(async (transaction) => {
      return this.storage.run(transaction, work)
    }, { accessMode: 'read only', isolationLevel: 'repeatable read' })
  }

  /*
   * Opens every transaction that writes; a nested call joins the open one.
   * `principal` is the author of the writes; `undefined` when nobody is signed in yet.
   */
  public async write<Result>(principal: Pick<SessionPrincipal, 'userId'> | undefined, work: () => Promise<Result>) {
    if (this.storage.getStore() !== undefined) {
      return work()
    }

    return this.drizzleService.database.transaction(async (transaction) => {
      const traceId = trace.getActiveSpan()?.spanContext().traceId ?? ''

      // History and event rows read their author and trace from these settings. `set_config(…, true)` is `SET LOCAL`, which takes no parameter.
      await transaction.execute(sql`select set_config('app.user_id', ${principal?.userId ?? ''}, true), set_config('app.trace_id', ${traceId}, true)`)

      return this.storage.run(transaction, work)
    })
  }

  // Repositories write, and read documents, through it: a write outside `write` fails instead of skipping `set_config`.
  public get current() {
    const transaction = this.storage.getStore()

    if (transaction === undefined) {
      throw new Error('No open transaction: go through Transactions.read or Transactions.write.')
    }

    return transaction
  }

}

export { Transactions }
export type { Transaction }
