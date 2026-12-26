import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt } from 'drizzle-pg-dialect/comparison/comparison'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { passkeyChallengeTable } from '../database/schema/passkey-challenge-table.ts'
import { passkeyTable } from '../database/schema/passkey-table.ts'
import { deleteExpiredBatch } from '../database/schema/table-kinds/ephemeral.ts'
import { Transactions } from '../database/transactions.ts'

import type { Buffer } from 'node:buffer'

type NewChallenge = Pick<typeof passkeyChallengeTable.$inferInsert, 'challengeHash' | 'emailHash' | 'purpose' | 'userId'>
type NewPasskey = Pick<typeof passkeyTable.$inferInsert, 'counter' | 'credentialId' | 'isBackedUp' | 'publicKey' | 'transports' | 'userId'>

const PURGE_BATCH_SIZE = 100

@Injectable()
class PasskeysRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // Whether the user had this passkey.
  public async deleteOwn(userId: string, id: string) {
    const rows = await this.transactions.current
      .delete(passkeyTable)
      .where(queryCondition(and(eq(passkeyTable.id, id), eq(passkeyTable.userId, userId))))
      .returning({ id: passkeyTable.id })

    return rows.length > 0
  }

  // Locked: two responses of the same passkey do not both pass the check of its counter.
  public async findByCredentialId(credentialId: string) {
    const [row] = await this.transactions.current
      .select({
        credentialId: passkeyTable.credentialId,
        id: passkeyTable.id,
        userId: passkeyTable.userId,
        counter: passkeyTable.counter,
        publicKey: passkeyTable.publicKey,
      })
      .from(passkeyTable)
      .where(queryCondition(eq(passkeyTable.credentialId, credentialId)))
      .for('update')

    return row
  }

  // The passkeys of a user, oldest first.
  public async findOwn(userId: string) {
    return this.transactions.current
      .select({
        credentialId: passkeyTable.credentialId,
        id: passkeyTable.id,
        createdAt: passkeyTable.createdAt,
        isBackedUp: passkeyTable.isBackedUp,
        lastUsedAt: passkeyTable.lastUsedAt,
        transports: passkeyTable.transports,
      })
      .from(passkeyTable)
      .where(queryCondition(eq(passkeyTable.userId, userId)))
      .orderBy(sortKeys(asc(passkeyTable.id)))
  }

  public async insertChallenge(challenge: NewChallenge) {
    // Expired rows go as new ones come, without waiting for the purge.
    await deleteExpiredBatch(this.transactions.current, passkeyChallengeTable, PURGE_BATCH_SIZE)
    await this.transactions.current.insert(passkeyChallengeTable).values(insertValues(passkeyChallengeTable, challenge))
  }

  // Whether the passkey was inserted: not when its credential is already registered.
  public async insertIfAbsent(passkey: NewPasskey) {
    const rows = await this.transactions.current
      .insert(passkeyTable)
      .values(insertValues(passkeyTable, passkey))
      .onConflictDoNothing(conflictDoNothing(passkeyTable, { target: passkeyTable.credentialId }))
      .returning({ id: passkeyTable.id })

    return rows.length > 0
  }

  public async setUsed(id: string, { counter, isBackedUp }: { counter: number; isBackedUp: boolean; }) {
    await this.transactions.current
      .update(passkeyTable)
      .set(updateSet(passkeyTable, { counter, isBackedUp, lastUsedAt: now() }))
      .where(queryCondition(eq(passkeyTable.id, id)))
  }

  // Deletes a challenge that has not expired, and returns it.
  public async takeChallenge(challengeHash: Buffer) {
    const [row] = await this.transactions.current
      .delete(passkeyChallengeTable)
      .where(queryCondition(and(eq(passkeyChallengeTable.challengeHash, challengeHash), gt(passkeyChallengeTable.expiresAt, now()))))
      .returning({ userId: passkeyChallengeTable.userId, emailHash: passkeyChallengeTable.emailHash, purpose: passkeyChallengeTable.purpose })

    return row
  }

}

export { PasskeysRepository }
