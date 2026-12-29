import { Body, Controller, Delete, HttpCode, HttpStatus, Post, Res, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { authenticationProblemSchema, createProblemSchema, ProblemException, validationProblemSchema } from '../problems/problem.ts'

import { AccountsService } from './accounts.service.ts'
import { createSessionSchema, passkeyRequestOptionsSchema, refreshSessionSchema, sessionTokensSchema } from './auth-schema.ts'
import { currentPrincipal } from './current-principal.ts'
import { PasskeyCeremoniesService } from './passkey-ceremonies.service.ts'
import { publicRoute } from './public-route.ts'
import { INVALID_TOKEN_CHALLENGE } from './session.guard.ts'
import { SessionsService } from './sessions.service.ts'

import type { FastifyReply } from 'fastify'

import type { CreateSession, RefreshSession } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

const createSessionProblemSchema = createProblemSchema('CreateSessionProblem', ['passkey-rejected'])

@Controller('sessions')
@UseGuards(ThrottlerGuard)
@ApiTags('auth')
class SessionsController {

  public constructor(
    private readonly accountsService: AccountsService,
    private readonly passkeyCeremoniesService: PasskeyCeremoniesService,
    private readonly sessionsService: SessionsService,
  ) {
    // Dependencies are parameter properties.
  }

  @Post()
  @ApiOperation({ operationId: 'createSession', security: [], summary: 'Sign in with a passkey' })
  @ApiResponse({ description: 'Signed in', standardSchema: sessionTokensSchema, status: HttpStatus.CREATED })
  @ApiResponse({ standardSchema: createSessionProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @publicRoute()
  @SerializeOptions({ schema: sessionTokensSchema })
  public async create(@Body({ schema: createSessionSchema }) { credential }: CreateSession) {
    return this.sessionsService.start(await this.passkeyCeremoniesService.verifyAuthentication(credential))
  }

  @Post('guest')
  @ApiOperation({ operationId: 'createGuestSession', security: [], summary: 'Start without an account: create a guest, and open the only session that reaches their data. A sign-up with this session keeps the data' })
  @ApiResponse({ description: 'Created', standardSchema: sessionTokensSchema, status: HttpStatus.CREATED })
  @publicRoute()
  @SerializeOptions({ schema: sessionTokensSchema })
  public async createGuest() {
    return this.accountsService.createGuest()
  }

  @Post('passkey-options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'createSessionOptions', security: [], summary: 'Get the options to sign in with a passkey, valid once for 5 minutes' })
  @ApiResponse({ standardSchema: passkeyRequestOptionsSchema, status: HttpStatus.OK })
  @publicRoute()
  @SerializeOptions({ schema: passkeyRequestOptionsSchema })
  public async createOptions() {
    return this.passkeyCeremoniesService.createAuthenticationOptions()
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'refreshSession', security: [], summary: 'Replace both tokens of a session. A refresh token replaced twice is refused, and closes the session' })
  @ApiResponse({ standardSchema: sessionTokensSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @publicRoute()
  @SerializeOptions({ schema: sessionTokensSchema })
  public async refresh(@Body({ schema: refreshSessionSchema }) { refreshToken }: RefreshSession, @Res({ passthrough: true }) reply: FastifyReply) {
    const tokens = await this.sessionsService.refresh(refreshToken)

    if (tokens === undefined) {
      reply.header('WWW-Authenticate', INVALID_TOKEN_CHALLENGE)

      throw new ProblemException('authentication-required')
    }

    return tokens
  }

  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteCurrentSession', summary: 'Sign out' })
  @ApiResponse({ description: 'Signed out', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  public async revokeCurrent(@currentPrincipal() principal: SessionPrincipal) {
    await this.sessionsService.revokeCurrent(principal)
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteOtherSessions', summary: 'Close the sessions of the caller on other devices' })
  @ApiResponse({ description: 'Closed', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  public async revokeOthers(@currentPrincipal() principal: SessionPrincipal) {
    await this.sessionsService.revokeOthers(principal)
  }

}

export { SessionsController }
