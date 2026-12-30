import { Injectable, NotFoundException } from '@nestjs/common'
import * as z from 'zod'

import { AccountsService } from '../auth/accounts.service.ts'
import { ACCESS_TOKEN_LIFETIME, SessionsService } from '../auth/sessions.service.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { AdminUsersRepository } from './admin-users.repository.ts'

import type { AdminUserPage, AdminUserQuery } from './admin-user-schema.ts'

@Injectable()
class AdminUsersService {

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest injects each dependency as its own parameter.
  public constructor(
    private readonly accountsService: AccountsService,
    private readonly adminUsersRepository: AdminUsersRepository,
    private readonly pageCursors: PageCursors,
    private readonly sessionsService: SessionsService,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  private async rejectUnknown(id: string) {
    if (!await this.adminUsersRepository.exists(id)) {
      throw new NotFoundException()
    }
  }

  // As the user would: the recipes stay, without author name. An administrator deletes their own account in the app.
  public async delete(principal: SessionPrincipal, id: string) {
    if (id === principal.userId) {
      throw new ProblemException('own-account')
    }

    await this.rejectUnknown(id)
    // The administrator is the author of the writes, which the nested transaction joins.
    await this.transactions.write(principal, async () => {
      await this.accountsService.delete({ userId: id })
    })
  }

  // The user signs in again on each device. A guest would lose their data, which nothing else reaches.
  public async revokeSessions(principal: SessionPrincipal, id: string) {
    await this.rejectUnknown(id)

    await this.transactions.write(principal, async () => {
      const { email } = await this.accountsService.get({ userId: id })

      if (email === null) {
        throw new ProblemException('account-required')
      }

      await this.sessionsService.revokeAll({ userId: id })
    })
  }

  public async search({ cursor, kind, limit, q }: AdminUserQuery): Promise<AdminUserPage> {
    // A cursor written for another search is refused.
    const search = JSON.stringify({ kind, q })
    const position = this.pageCursors.read(cursor, z.object({ id: z.uuid(), search: z.literal(search) }))
    const rows = await this.adminUsersRepository.search({ kind, text: q }, { afterId: position?.id, limit: limit + 1 })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, ({ id }) => {
      return { id, search }
    })

    return {
      items: items.map(({ accessTokenExpiresAt, createdAt, ...user }) => {
        return {
          ...user,
          createdAt: formatInstant(createdAt),
          lastActiveAt: accessTokenExpiresAt === null ? null : formatInstant(accessTokenExpiresAt.subtract(ACCESS_TOKEN_LIFETIME)),
        }
      }),
      nextCursor,
    }
  }

}

export { AdminUsersService }
