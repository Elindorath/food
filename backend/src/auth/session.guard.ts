import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Reflector } from '@nestjs/core'

import type { Config } from '../config/config.ts'
import { ProblemException } from '../problems/problem.ts'

import { optionalSession } from './optional-session.ts'
import { publicRoute } from './public-route.ts'
import { SessionsService } from './sessions.service.ts'
import { DEVELOPMENT_SESSION_ID } from './sessions.ts'

import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { SessionPrincipal } from './sessions.ts'

const INVALID_TOKEN_CHALLENGE = 'Bearer error="invalid_token"'
const bearerPattern = /^Bearer +(?<token>[\w.~+/-]+=*)$/iu

const readBearerToken = (authorization: string | undefined) => {
  return authorization === undefined ? undefined : bearerPattern.exec(authorization)?.groups?.token
}

// RFC 6750 §3: no error code without a bearer token, `invalid_token` when it fails.
const rejectRequest = (reply: FastifyReply, token: string | undefined): never => {
  reply.header('WWW-Authenticate', token === undefined ? 'Bearer' : INVALID_TOKEN_CHALLENGE)

  throw new ProblemException('authentication-required')
}

/*
 * Sets the principal of the access token on the request. A public route takes any request, one whose session is
 * optional takes a request without `Authorization`.
 * In development, a request without `Authorization` acts as the `DEV_SESSION_USER_ID` user, if it is set.
 */
@Injectable()
class SessionGuard implements CanActivate {

  private readonly developmentUserId: string | undefined

  public constructor(
    configService: ConfigService<Config, true>,
    private readonly reflector: Reflector,
    private readonly sessionsService: SessionsService,
  ) {
    this.developmentUserId = configService.get('auth.developmentSessionUserId', { infer: true })
  }

  private async findPrincipal(request: FastifyRequest, token: string | undefined): Promise<SessionPrincipal | undefined> {
    if (request.headers.authorization === undefined && this.developmentUserId !== undefined) {
      return { sessionId: DEVELOPMENT_SESSION_ID, userId: this.developmentUserId }
    }

    return token === undefined ? undefined : this.sessionsService.authenticate(token)
  }

  // eslint-disable-next-line sonarjs/no-invariant-returns -- A refused request throws.
  public async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp()
    const request = http.getRequest<FastifyRequest & { session?: SessionPrincipal; }>()
    const isPublic = this.reflector.get(optionalSession, context.getHandler())
      ? request.headers.authorization === undefined
      : this.reflector.getAllAndOverride(publicRoute, [context.getHandler(), context.getClass()])

    if (isPublic) {
      return true
    }

    const token = readBearerToken(request.headers.authorization)

    request.session = await this.findPrincipal(request, token) ?? rejectRequest(http.getResponse<FastifyReply>(), token)

    return true
  }

}

export { INVALID_TOKEN_CHALLENGE, SessionGuard }
