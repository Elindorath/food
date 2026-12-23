import { Controller, Get } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { describe, expect, it } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { currentPrincipal } from './current-principal.ts'
import { DevelopmentSessionGuard } from './development-session.guard.ts'
import { publicRoute } from './public-route.ts'

import type { SessionPrincipal } from './sessions.ts'

const USER_ID = '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f'

// The app, with `developmentSessionUserId` as the dev session user.
const createApp = async (developmentSessionUserId: string | undefined) => {
  return createApiApp(PrincipalController, [{ provide: ConfigService, useValue: new ConfigService({ auth: { developmentSessionUserId } }) }])
}

@Controller('principal')
class PrincipalController {

  @Get()
  public read(@currentPrincipal() principal: SessionPrincipal) {
    return { principal }
  }

  @Get('public')
  @publicRoute()
  public readPublic() {
    return { isPublic: true }
  }

}

describe(DevelopmentSessionGuard, () => {
  it('should pass the dev session user to the controller', async () => {
    expect.assertions(1)

    const app = await createApp(USER_ID)
    const response = await app.inject({ method: 'GET', url: '/principal' })

    expect(response.json()).toStrictEqual({ principal: { sessionId: 'development', userId: USER_ID } })

    await app.close()
  })

  it('should refuse the request when no dev session user is set', async () => {
    expect.assertions(4)

    const app = await createApp(undefined)
    const response = await app.inject({ method: 'GET', url: '/principal' })

    expect(response.statusCode).toBe(401)
    expect(response.headers['www-authenticate']).toBe('Bearer')
    expect(response.headers['content-type']).toBe('application/problem+json; charset=utf-8')
    expect(response.json()).toMatchObject({ code: 'authentication-required', status: 401 })

    await app.close()
  })

  it('should let a public route through without a session', async () => {
    expect.assertions(2)

    const app = await createApp(undefined)
    const response = await app.inject({ method: 'GET', url: '/principal/public' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual({ isPublic: true })

    await app.close()
  })
})
