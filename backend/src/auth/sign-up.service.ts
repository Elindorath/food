import { randomUUIDv7 } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { Mailer } from '../mail/mailer.ts'
import { ProblemException } from '../problems/problem.ts'

import { AccountsService } from './accounts.service.ts'
import { createExistingAccountEmail, createSignUpCodeEmail } from './auth-emails.ts'
import { EmailCodesService } from './email-codes.service.ts'
import { PasskeyCeremoniesService } from './passkey-ceremonies.service.ts'

import type { SignUp, SignUpOptionsRequest } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

const SIGN_UP = 'SIGN_UP'

@Injectable()
class SignUpService {

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest injects each dependency as its own parameter.
  public constructor(
    private readonly accountsService: AccountsService,
    private readonly emailCodesService: EmailCodesService,
    private readonly mailer: Mailer,
    private readonly passkeyCeremoniesService: PasskeyCeremoniesService,
  ) {
    // Dependencies are parameter properties.
  }

  // The user who becomes the account: the guest of the session, or a new one.
  private async findNewAccountId(principal: SessionPrincipal | undefined) {
    if (principal === undefined) {
      return randomUUIDv7()
    }

    const { id, email } = await this.accountsService.get(principal)

    return email === null ? id : randomUUIDv7()
  }

  // The options to register the first passkey of an account, whose address the code verifies.
  public async createOptions({ name, code, email }: SignUpOptionsRequest, principal: SessionPrincipal | undefined) {
    await this.emailCodesService.consume(email, SIGN_UP, code)

    return this.passkeyCeremoniesService.createRegistrationOptions(SIGN_UP, {
      name,
      userId: await this.findNewAccountId(principal),
      email,
      emailHash: this.emailCodesService.hashEmail(email),
    })
  }

  // Sends a code to create an account, or says in the email that the address has one: the caller cannot tell.
  public async sendCode(email: string) {
    const account = await this.accountsService.findByEmail(email)
    const code = await this.emailCodesService.issue(email, SIGN_UP, account === undefined)

    await this.mailer.send(code === undefined ? createExistingAccountEmail(email) : createSignUpCodeEmail(email, code))
  }

  // Creates the account with the passkey of the device, and opens a session.
  public async signUp({ name, credential, email }: SignUp) {
    const { emailHash, passkey } = await this.passkeyCeremoniesService.verifyRegistration(SIGN_UP, credential)

    // The address must be the one the code verified.
    if (emailHash?.equals(this.emailCodesService.hashEmail(email)) !== true) {
      throw new ProblemException('passkey-rejected')
    }

    return this.accountsService.create({ name, email }, passkey)
  }

}

export { SignUpService }
