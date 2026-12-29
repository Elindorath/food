import { Controller, Get } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { describe, expect, it, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { currentPrincipal } from './current-principal.ts'
import { optionalSession } from './optional-session.ts'
import { publicRoute } from './public-route.ts'
import { SessionGuard } from './session.guard.ts'
import { SessionsService } from './sessions.service.ts'

import type { SessionPrincipal } from './sessions.ts'

const USER_ID = '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f'
const principal = { sessionId: '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9a', userId: '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9b' }
const URL = '/principal'

// The app, where `token` is the only valid token, with `developmentSessionUserId` as the dev session user.
const createApp = async (developmentSessionUserId?: string) => {
  const authenticate = vi.fn<SessionsService['authenticate']>(async (token) => {
    return token === 'token' ? principal : undefined
  })

  return createApiApp(PrincipalController, [
    { provide: ConfigService, useValue: new ConfigService({ auth: { developmentSessionUserId } }) },
    { provide: SessionsService, useValue: { authenticate } },
  ])
}

@Controller('principal')
class PrincipalController {

  @Get()
  public read(@currentPrincipal() caller: SessionPrincipal) {
    return { caller }
  }

  @Get('optional')
  @optionalSession()
  public readOptional(@currentPrincipal() caller: SessionPrincipal | undefined) {
    return { caller: caller ?? null }
  }

  @Get('public')
  @publicRoute()
  public readPublic() {
    return { isPublic: true }
  }

}

describe(SessionGuard, () => {
  it.for(['Bearer token', 'bearer token'])('should pass the user of the token to the controller for %s', async (authorization) => {
    expect.assertions(1)

    const app = await createApp()
    const response = await app.inject({ headers: { authorization }, method: 'GET', url: URL })

    expect(response.json()).toStrictEqual({ caller: principal })

    await app.close()
  })

  it.for([
    { authorization: undefined, challenge: 'Bearer' },
    { authorization: 'Basic token', challenge: 'Bearer' },
    { authorization: 'Bearer other', challenge: 'Bearer error="invalid_token"' },
  ])('should refuse the authorization $authorization', async ({ authorization, challenge }) => {
    expect.assertions(4)

    const app = await createApp()
    const response = await app.inject({ headers: authorization === undefined ? {} : { authorization }, method: 'GET', url: URL })

    expect(response.statusCode).toBe(401)
    expect(response.headers['www-authenticate']).toBe(challenge)
    expect(response.headers['content-type']).toBe('application/problem+json; charset=utf-8')
    expect(response.json()).toMatchObject({ code: 'authentication-required', status: 401 })

    await app.close()
  })

  it('should act as the dev session user without authorization only', async () => {
    expect.assertions(2)

    const app = await createApp(USER_ID)
    const withoutToken = await app.inject({ method: 'GET', url: URL })
    const withWrongToken = await app.inject({ headers: { authorization: 'Bearer other' }, method: 'GET', url: URL })

    expect(withoutToken.json()).toStrictEqual({ caller: { sessionId: 'development', userId: USER_ID } })
    expect(withWrongToken.statusCode).toBe(401)

    await app.close()
  })

  it.for([
    { authorization: undefined, body: { caller: null }, status: 200 },
    { authorization: 'Bearer token', body: { caller: principal }, status: 200 },
    { authorization: 'Bearer other', body: { code: 'authentication-required' }, status: 401 },
  ])('should answer $status on a route with an optional session for the authorization $authorization', async ({ authorization, body, status }) => {
    expect.assertions(2)

    const app = await createApp()
    const response = await app.inject({ headers: authorization === undefined ? {} : { authorization }, method: 'GET', url: '/principal/optional' })

    expect(response.statusCode).toBe(status)
    expect(response.json()).toMatchObject(body)

    await app.close()
  })

  it('should let a public route through without a session', async () => {
    expect.assertions(2)

    const app = await createApp()
    const response = await app.inject({ method: 'GET', url: '/principal/public' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual({ isPublic: true })

    await app.close()
  })
})
