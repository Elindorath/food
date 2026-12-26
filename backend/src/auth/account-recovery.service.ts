import { Injectable, Logger } from '@nestjs/common'

import { Mailer } from '../mail/mailer.ts'
import { ProblemException } from '../problems/problem.ts'

import { AccountsService } from './accounts.service.ts'
import { createRecoveredAccountEmail, createRecoveryCodeEmail, createUnknownAccountEmail } from './auth-emails.ts'
import { EmailCodesService } from './email-codes.service.ts'
import { PasskeyCeremoniesService } from './passkey-ceremonies.service.ts'

import type { AccountRecovery, RecoveryOptionsRequest } from './auth-schema.ts'

const RECOVERY = 'RECOVERY'

@Injectable()
class AccountRecoveryService {

  private readonly logger = new Logger(AccountRecoveryService.name)

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest injects each dependency as its own parameter.
  public constructor(
    private readonly accountsService: AccountsService,
    private readonly emailCodesService: EmailCodesService,
    private readonly mailer: Mailer,
    private readonly passkeyCeremoniesService: PasskeyCeremoniesService,
  ) {
    // Dependencies are parameter properties.
  }

  // The recovery is done: an email that cannot be sent does not make it fail.
  private async notify(email: string) {
    try {
      await this.mailer.send(createRecoveredAccountEmail(email))
    } catch (error) {
      this.logger.error({ err: error, msg: 'recovery notice not sent' })
    }
  }

  // The options to register a new passkey on the account of the address, which the code verifies.
  public async createOptions({ code, email }: RecoveryOptionsRequest) {
    await this.emailCodesService.consume(email, RECOVERY, code)

    const account = await this.accountsService.findByEmail(email)

    // Deleted since the code was sent.
    if (account === undefined) {
      throw new ProblemException('email-code-rejected')
    }

    return this.passkeyCeremoniesService.createRegistrationOptions(RECOVERY, { ...account, email })
  }

  // Adds the passkey of the device to the account, closes its sessions, opens one and tells the owner of the address.
  public async recover({ credential }: AccountRecovery) {
    const { passkey } = await this.passkeyCeremoniesService.verifyRegistration(RECOVERY, credential)
    const { email, session } = await this.accountsService.recover(passkey)

    await this.notify(email)

    return session
  }

  // Sends a code to recover the account of the address, or says in the email that there is none: the caller cannot tell.
  public async sendCode(email: string) {
    const account = await this.accountsService.findByEmail(email)
    const code = await this.emailCodesService.issue(email, RECOVERY, account !== undefined)

    await this.mailer.send(code === undefined ? createUnknownAccountEmail(email) : createRecoveryCodeEmail(email, code))
  }

}

export { AccountRecoveryService }
