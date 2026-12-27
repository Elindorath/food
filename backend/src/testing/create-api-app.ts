import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter } from '@nestjs/platform-fastify'

import { SessionsService } from '../auth/sessions.service.ts'
import { useHttpConventions } from '../common/http/http-conventions.ts'
import { GLOBAL_PROVIDERS } from '../global-providers.ts'

import type { Provider, Type } from '@nestjs/common'

const DEVELOPMENT_USER_ID = '019b0f7e-0000-7000-8000-000000000001'

// `controller` behind the global providers and hooks of the app, as the development user. `providers` replace those of the same token.
const createApiApp = async (controller: Type, providers: Provider[]) => {
  @Module({
    controllers: [controller],
    providers: [
      { provide: ConfigService, useValue: new ConfigService({ auth: { developmentSessionUserId: DEVELOPMENT_USER_ID } }) },
      // No token is valid.
      { provide: SessionsService, useValue: { authenticate: rejectToken } },
      ...GLOBAL_PROVIDERS,
      ...providers,
    ],
  })
  class TestModule {}

  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS types its options as a class and expects a literal.
  const app = await NestFactory.create(TestModule, new FastifyAdapter(), { logger: false })

  useHttpConventions(app)
  await app.init()
  await app.getHttpAdapter().getInstance()
    .ready()

  return app
}

const rejectToken: SessionsService['authenticate'] = async () => {
  return undefined
}

export { createApiApp, DEVELOPMENT_USER_ID }
