import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import { AccountsService } from '../auth/accounts.service.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import type { Config } from '../config/config.ts'
import { ProblemException } from '../problems/problem.ts'

import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

/*
 * Lets through the accounts whose address is in `ADMIN_EMAILS`. An address is verified by a code before its account
 * exists. Runs after `SessionGuard`, which sets the principal. Read at each request: an account deleted loses its access.
 */
@Injectable()
class AdministratorGuard implements CanActivate {

  private readonly adminEmails: ReadonlySet<string>

  public constructor(configService: ConfigService<Config, true>, private readonly accountsService: AccountsService) {
    this.adminEmails = new Set(configService.get('auth.adminEmails', { infer: true }))
  }

  public async canActivate(context: ExecutionContext) {
    const { session } = context.switchToHttp().getRequest<FastifyRequest & { session: SessionPrincipal; }>()
    const { email } = await this.accountsService.get(session)

    if (email === null || !this.adminEmails.has(email)) {
      throw new ProblemException('administrator-required')
    }

    return true
  }

}

export { AdministratorGuard }
