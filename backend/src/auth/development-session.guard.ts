import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import type { Config } from '../config/config.ts'
import { ProblemException } from '../problems/problem.ts'

import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { SessionPrincipal } from './sessions.ts'

const DEVELOPMENT_SESSION_ID = 'development'

// Every request acts as the `DEV_SESSION_USER_ID` user, which is only set in development. Without it, every request is refused as `SessionGuard` refuses a request without token.
@Injectable()
class DevelopmentSessionGuard implements CanActivate {

  private readonly userId: string | undefined

  public constructor(configService: ConfigService<Config, true>) {
    this.userId = configService.get('auth.developmentSessionUserId', { infer: true })
  }

  public canActivate(context: ExecutionContext) {
    const http = context.switchToHttp()

    if (this.userId === undefined) {
      http.getResponse<FastifyReply>().header('WWW-Authenticate', 'Bearer')

      throw new ProblemException('authentication-required')
    }

    http.getRequest<FastifyRequest & { session?: SessionPrincipal; }>().session = { sessionId: DEVELOPMENT_SESSION_ID, userId: this.userId }

    return true
  }

}

export { DevelopmentSessionGuard }
