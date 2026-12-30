import { randomUUIDv7 } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { AccountsRepository } from './accounts.repository.ts'
import { PasskeysRepository } from './passkeys.repository.ts'
import { SessionsService } from './sessions.service.ts'

import type { AsyncReturnType } from 'type-fest'

import type { PasskeyCeremoniesService } from './passkey-ceremonies.service.ts'
import type { SessionPrincipal } from './sessions.ts'

type VerifiedPasskey = AsyncReturnType<PasskeyCeremoniesService['verifyRegistration']>['passkey']

const PASSKEY_REJECTED = 'passkey-rejected'

@Injectable()
class AccountsService {

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest injects each dependency as its own parameter.
  public constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly passkeysRepository: PasskeysRepository,
    private readonly sessionsService: SessionsService,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  private async insertPasskey(passkey: VerifiedPasskey) {
    if (!await this.passkeysRepository.insertIfAbsent(passkey)) {
      throw new ProblemException(PASSKEY_REJECTED)
    }
  }

  /*
   * Creates the account of a verified address with its first passkey, and opens a session. A guest keeps their data;
   * the session they had is closed, as it lives longer than that of an account.
   */
  public async create({ name, email }: { email: string; name: string; }, passkey: VerifiedPasskey) {
    const { userId } = passkey

    return this.transactions.write({ userId }, async () => {
      // The guest may have created an account since the code was used.
      const identity = await this.accountsRepository.findIdentity(userId)

      if (identity !== undefined || !await this.accountsRepository.insertIfAbsent({ name, userId, email })) {
        throw new ProblemException('account-exists')
      }

      await this.insertPasskey(passkey)
      await this.sessionsService.revokeAll({ userId })

      return this.sessionsService.start(userId)
    })
  }

  // Creates a user without identity, and opens the only session that reaches their data.
  public async createGuest() {
    const userId = randomUUIDv7()

    return this.transactions.write({ userId }, async () => {
      await this.accountsRepository.insertUserIfAbsent(userId)

      return this.sessionsService.start(userId)
    })
  }

  /*
   * Deletes the account and the data of the user, at their request or an administrator's. The `user` row stays,
   * without identity: the recipes, which other users plan and save, reference it.
   */
  public async delete(principal: Pick<SessionPrincipal, 'userId'>) {
    await this.transactions.write(principal, async () => {
      await this.accountsRepository.deleteIdentity(principal.userId)
      await this.accountsRepository.deleteOwnedData(principal.userId)
    })
  }

  public async findByEmail(email: string) {
    return this.transactions.read(async () => {
      return this.accountsRepository.findByEmail(email)
    })
  }

  // The user of the session, without name and address for a guest.
  public async get({ userId }: Pick<SessionPrincipal, 'userId'>) {
    const identity = await this.transactions.read(async () => {
      return this.accountsRepository.findIdentity(userId)
    })

    return { id: userId, name: identity?.name ?? null, email: identity?.email ?? null }
  }

  // Adds a passkey to the account, closes its sessions and opens one.
  public async recover(passkey: VerifiedPasskey) {
    const { userId } = passkey

    return this.transactions.write({ userId }, async () => {
      const email = await this.accountsRepository.findEmailForUpdate(userId)

      // Deleted since the code was used.
      if (email === undefined) {
        throw new ProblemException(PASSKEY_REJECTED)
      }

      await this.insertPasskey(passkey)
      await this.sessionsService.revokeAll({ userId })

      return { email, session: await this.sessionsService.start(userId) }
    })
  }

}

export { AccountsService }
