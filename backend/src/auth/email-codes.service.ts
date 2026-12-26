import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import type { Config } from '../config/config.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { EmailCodesRepository } from './email-codes.repository.ts'

import type { EmailCodePurpose } from './email-codes.repository.ts'

const CODE_LENGTH = 6
const CODE_COUNT = 1_000_000
const MAX_EMAILS_PER_HOUR = 5

@Injectable()
class EmailCodesService {

  private readonly key: Uint8Array

  public constructor(
    configService: ConfigService<Config, true>,
    private readonly emailCodesRepository: EmailCodesRepository,
    private readonly transactions: Transactions,
  ) {
    this.key = configService.get('auth.emailCodeKey', { infer: true })
  }

  // Each part of the message is a member of a JSON array: two different messages never read the same.
  private computeHmac(...message: string[]) {
    return createHmac('sha256', this.key).update(JSON.stringify(message))
      .digest()
  }

  // Uses the code of the address, or fails when it is wrong, expired, replaced, used or tried too often.
  public async consume(email: string, purpose: EmailCodePurpose, code: string) {
    const emailHash = this.hashEmail(email)

    // The attempt is committed before the failure is thrown.
    const isValid = await this.transactions.write(undefined, async () => {
      const codeHash = await this.emailCodesRepository.takeAttempt(emailHash, purpose)

      if (codeHash === undefined || !timingSafeEqual(this.computeHmac('code', email, purpose, code), codeHash)) {
        return false
      }

      await this.emailCodesRepository.invalidate(emailHash, purpose)

      return true
    })

    if (!isValid) {
      throw new ProblemException('email-code-rejected')
    }
  }

  public hashEmail(email: string) {
    return this.computeHmac('email', email)
  }

  /*
   * Counts an email to the address, and returns the code to write in it, which replaces the previous one.
   * Without a code when `hasCode` is false: the email then says something else, under the same limit.
   */
  public async issue(email: string, purpose: EmailCodePurpose, hasCode: boolean) {
    const emailHash = this.hashEmail(email)
    const code = hasCode ? String(randomInt(CODE_COUNT)).padStart(CODE_LENGTH, '0') : undefined

    await this.transactions.write(undefined, async () => {
      await this.emailCodesRepository.lockAddress(emailHash)

      if (await this.emailCodesRepository.countRecent(emailHash) >= MAX_EMAILS_PER_HOUR) {
        throw new ProblemException('too-many-email-codes')
      }

      await this.emailCodesRepository.invalidate(emailHash, purpose)
      await this.emailCodesRepository.insert({ codeHash: code === undefined ? null : this.computeHmac('code', email, purpose, code), emailHash, purpose })
    })

    return code
  }

}

export { EmailCodesService }
