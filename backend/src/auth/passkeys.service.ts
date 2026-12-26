import { Injectable, NotFoundException } from '@nestjs/common'

import { formatInstant } from '../common/zod/instant-schema.ts'
import { Transactions } from '../database/transactions.ts'

import { PasskeysRepository } from './passkeys.repository.ts'

import type { Passkey } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

@Injectable()
class PasskeysService {

  public constructor(private readonly passkeysRepository: PasskeysRepository, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // Deletes a passkey of the caller. The last one can go too: a code sent by email recovers the account.
  public async delete(principal: SessionPrincipal, id: string) {
    const isDeleted = await this.transactions.write(principal, async () => {
      return this.passkeysRepository.deleteOwn(principal.userId, id)
    })

    if (!isDeleted) {
      throw new NotFoundException()
    }
  }

  // The passkeys of the caller, oldest first.
  public async list(principal: SessionPrincipal): Promise<Passkey[]> {
    const rows = await this.transactions.read(async () => {
      return this.passkeysRepository.findOwn(principal.userId)
    })

    return rows.map(({ id, createdAt, isBackedUp, lastUsedAt }) => {
      return { id, createdAt: formatInstant(createdAt), isBackedUp, lastUsedAt: lastUsedAt === null ? null : formatInstant(lastUsedAt) }
    })
  }

}

export { PasskeysService }
