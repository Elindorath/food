import { Module } from '@nestjs/common'
import { ThrottlerModule } from '@nestjs/throttler'

import { DrizzleModule } from '../database/drizzle.module.ts'
import { MailModule } from '../mail/mail.module.ts'

import { AccountsRepository } from './accounts.repository.ts'
import { AccountsService } from './accounts.service.ts'
import { AccountRecoveryController } from './account-recovery.controller.ts'
import { AccountRecoveryService } from './account-recovery.service.ts'
import { EmailCodesRepository } from './email-codes.repository.ts'
import { EmailCodesService } from './email-codes.service.ts'
import { MyPasskeysController } from './my-passkeys.controller.ts'
import { PasskeysRepository } from './passkeys.repository.ts'
import { PasskeysService } from './passkeys.service.ts'
import { PasskeyCeremoniesService } from './passkey-ceremonies.service.ts'
import { SessionsController } from './sessions.controller.ts'
import { SessionsRepository } from './sessions.repository.ts'
import { SessionsService } from './sessions.service.ts'
import { SignUpController } from './sign-up.controller.ts'
import { SignUpService } from './sign-up.service.ts'

const REQUESTS_PER_WINDOW = 30
const WINDOW_IN_MILLISECONDS = 60_000

@Module({
  // Per route and IP address (/64 for IPv6), in the memory of the process: for the controllers guarded by `ThrottlerGuard`.
  imports: [DrizzleModule, MailModule, ThrottlerModule.forRoot([{ limit: REQUESTS_PER_WINDOW, ttl: WINDOW_IN_MILLISECONDS }])],
  exports: [AccountsService, SessionsService],
  controllers: [AccountRecoveryController, MyPasskeysController, SessionsController, SignUpController],
  providers: [
    AccountRecoveryService,
    AccountsRepository,
    AccountsService,
    EmailCodesRepository,
    EmailCodesService,
    PasskeyCeremoniesService,
    PasskeysRepository,
    PasskeysService,
    SessionsRepository,
    SessionsService,
    SignUpService,
  ],
})
export class AuthModule {}
