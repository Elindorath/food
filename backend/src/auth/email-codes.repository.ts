import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { add, subtract } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { intervalLiteral } from 'drizzle-pg-dialect/interval/interval'
import { isNotNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { emailCodeTable } from '../database/schema/email-code-table.ts'
import { deleteExpiredBatch } from '../database/schema/table-kinds/ephemeral.ts'
import { Transactions } from '../database/transactions.ts'

import type { Buffer } from 'node:buffer'

type EmailCodePurpose = NewEmailCode['purpose']
type NewEmailCode = Pick<typeof emailCodeTable.$inferInsert, 'codeHash' | 'emailHash' | 'purpose'>

const CODE_LIFETIME = Temporal.Duration.from({ minutes: 10 })
const MAX_ATTEMPTS = 5
const PURGE_BATCH_SIZE = 100

@Injectable()
class EmailCodesRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The emails sent to the address in the last hour, the lifetime of a row.
  public async countRecent(emailHash: Buffer) {
    const [row] = await this.transactions.current
      .select({ rows: count() })
      .from(emailCodeTable)
      .where(queryCondition(and(eq(emailCodeTable.emailHash, emailHash), gt(emailCodeTable.expiresAt, now()))))

    return row?.rows ?? 0
  }

  public async insert(code: NewEmailCode) {
    // Expired rows go as new ones come, without waiting for the purge.
    await deleteExpiredBatch(this.transactions.current, emailCodeTable, PURGE_BATCH_SIZE)
    await this.transactions.current.insert(emailCodeTable).values(insertValues(emailCodeTable, code))
  }

  // Makes the codes of the address for this purpose unusable.
  public async invalidate(emailHash: Buffer, purpose: EmailCodePurpose) {
    await this.transactions.current
      .update(emailCodeTable)
      .set(updateSet(emailCodeTable, { codeHash: null }))
      .where(queryCondition(and(eq(emailCodeTable.emailHash, emailHash), eq(emailCodeTable.purpose, purpose), isNotNull(emailCodeTable.codeHash))))
  }

  // Held until the end of the transaction: requests sent together do not exceed the limit of the address.
  public async lockAddress(emailHash: Buffer) {
    await this.transactions.current.execute(sql`select pg_advisory_xact_lock(${String(emailHash.readBigInt64BE())}::bigint)`)
  }

  // Counts an attempt on the usable code of the address, and returns its hash; `undefined` when there is none.
  public async takeAttempt(emailHash: Buffer, purpose: EmailCodePurpose) {
    const [row] = await this.transactions.current
      .update(emailCodeTable)
      .set(updateSet(emailCodeTable, { attempts: add(emailCodeTable.attempts, 1) }))
      .where(queryCondition(and(
        eq(emailCodeTable.emailHash, emailHash),
        eq(emailCodeTable.purpose, purpose),
        isNotNull(emailCodeTable.codeHash),
        lt(emailCodeTable.attempts, MAX_ATTEMPTS),
        gt(emailCodeTable.createdAt, subtract(now(), intervalLiteral(CODE_LIFETIME))),
      )))
      .returning({ codeHash: emailCodeTable.codeHash })

    return row?.codeHash ?? undefined
  }

}

export { EmailCodesRepository }
export type { EmailCodePurpose }
