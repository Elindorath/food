import { ConfigModule } from '@nestjs/config'
import { FastifyAdapter } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'

import { AuthModule } from '../auth/auth.module.ts'
import { useHttpConventions } from '../common/http/http-conventions.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'
import { DrizzleService } from '../database/drizzle.service.ts'
import { GLOBAL_PROVIDERS } from '../global-providers.ts'
import { Mailer } from '../mail/mailer.ts'
import type { Email } from '../mail/mailer.ts'
import { RecentSearchesModule } from '../recent-searches/recent-searches.module.ts'
import { UsersModule } from '../users/users.module.ts'

import { ORIGIN, RP_ID } from './passkey-device.ts'

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

const KEY_LENGTH = 32

// The routes of the accounts and of one kind of user data, on `drizzleService`. `emails` receives the emails sent.
const createAuthApp = async (drizzleService: DrizzleService) => {
  const emails: Email[] = []
  const auth = { passkeyRpId: RP_ID, emailCodeKey: new Uint8Array(KEY_LENGTH), passkeyOrigins: [ORIGIN] }
  const testingModule = await Test.createTestingModule({
    imports: [
      AuthModule,
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        isGlobal: true,
        load: [() => {
          return { auth }
        }],
      }),
      DrizzleModule,
      RecentSearchesModule,
      UsersModule,
    ],
    providers: GLOBAL_PROVIDERS,
  })
    // Only the database: closing the app leaves the pool of the test open.
    .overrideProvider(DrizzleService)
    .useValue({ database: drizzleService.database })
    .overrideProvider(Mailer)
    .useValue({
      send: async (email: Email) => {
        emails.push(email)
      },
    })
    .compile()
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS types its options as a class and expects a literal.
  const app = testingModule.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), { logger: false })

  useHttpConventions(app)
  await app.init()
  await app.getHttpAdapter().getInstance()
    .ready()

  return { app, emails }
}

export { createAuthApp }
