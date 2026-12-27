import { Buffer } from 'node:buffer'

import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server'
import { decodeClientDataJSON } from '@simplewebauthn/server/helpers'
import * as z from 'zod'

import type { Config } from '../config/config.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { PasskeysRepository } from './passkeys.repository.ts'
import { computeHash } from './session-tokens.ts'

import type { AsyncReturnType } from 'type-fest'

import type { PasskeyAuthentication, PasskeyRegistration } from './auth-schema.ts'

type Challenge = NonNullable<AsyncReturnType<PasskeysRepository['takeChallenge']>>

type RegisteringAccount = {
  email: string;
  name: string;
  userId: string;
  // For a sign-up only.
  emailHash?: Parameters<PasskeysRepository['takeChallenge']>[0];
}

type RegistrationPurpose = Exclude<Challenge['purpose'], 'AUTHENTICATION'>

const clientDataSchema = z.object({ challenge: z.string() })

// cspell:words RPID
const RP_NAME = 'Food'
// That of a stored challenge.
const TIMEOUT_MS = Temporal.Duration.from({ minutes: 5 }).total('milliseconds')

// Creates the WebAuthn challenges and verifies the responses to them.
@Injectable()
class PasskeyCeremoniesService {

  private readonly logger = new Logger(PasskeyCeremoniesService.name)

  private readonly origins: string[]

  private readonly rpId: string

  public constructor(
    configService: ConfigService<Config, true>,
    private readonly passkeysRepository: PasskeysRepository,
    private readonly transactions: Transactions,
  ) {
    this.origins = configService.get('auth.passkeyOrigins', { infer: true })
    this.rpId = configService.get('auth.passkeyRpId', { infer: true })
  }

  // The device wrote the client data: it may hold anything.
  private readChallenge(clientDataJson: string) {
    try {
      return clientDataSchema.parse(decodeClientDataJSON(clientDataJson)).challenge
    } catch {
      throw this.reject('unreadable client data')
    }
  }

  private reject(reason: string) {
    this.logger.warn({ msg: 'passkey response refused', reason })

    return new ProblemException('passkey-rejected')
  }

  // Uses the challenge of a response, in a transaction of its own: it stays used when the response is refused.
  private async takeChallenge(clientDataJson: string, purpose: Challenge['purpose']) {
    const challenge = this.readChallenge(clientDataJson)
    const stored = await this.transactions.write(undefined, async () => {
      return this.passkeysRepository.takeChallenge(computeHash(challenge))
    })

    if (stored?.purpose !== purpose) {
      throw this.reject('unknown challenge')
    }

    return { challenge, stored }
  }

  // Runs a verification of SimpleWebAuthn, which throws an error with the reason of a refusal.
  private async verify<Result extends { verified: boolean; }>(verification: () => Promise<Result>) {
    try {
      return await verification()
    } catch (error) {
      throw this.reject(Error.isError(error) ? error.message : 'unknown')
    }
  }

  // The options to sign in with. The device offers its own passkeys: the account is not known yet.
  public async createAuthenticationOptions() {
    const options = await generateAuthenticationOptions({ rpID: this.rpId, timeout: TIMEOUT_MS, userVerification: 'required' })

    await this.transactions.write(undefined, async () => {
      await this.passkeysRepository.insertChallenge({ challengeHash: computeHash(options.challenge), purpose: 'AUTHENTICATION' })
    })

    return options
  }

  // The options to register a passkey with, for an account that proved its address.
  public async createRegistrationOptions(purpose: RegistrationPurpose, { name, userId, email, emailHash }: RegisteringAccount) {
    return this.transactions.write({ userId }, async () => {
      const passkeys = await this.passkeysRepository.findOwn(userId)
      const options = await generateRegistrationOptions({
        rpID: this.rpId,
        rpName: RP_NAME,
        userDisplayName: name,
        userID: new Uint8Array(Buffer.from(userId)),
        userName: email,
        attestationType: 'none',
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        excludeCredentials: passkeys.map(({ credentialId }) => {
          return { id: credentialId }
        }),
        timeout: TIMEOUT_MS,
      })

      await this.passkeysRepository.insertChallenge({ userId, challengeHash: computeHash(options.challenge), emailHash, purpose })

      return options
    })
  }

  // The user whose passkey signed the challenge.
  public async verifyAuthentication(credential: PasskeyAuthentication) {
    const { challenge } = await this.takeChallenge(credential.response.clientDataJSON, 'AUTHENTICATION')

    return this.transactions.write(undefined, async () => {
      const passkey = await this.passkeysRepository.findByCredentialId(credential.id)

      if (passkey === undefined) {
        throw this.reject('unknown credential')
      }

      const { authenticationInfo, verified } = await this.verify(async () => {
        return verifyAuthenticationResponse({
          expectedRPID: this.rpId,
          credential: { id: passkey.credentialId, counter: passkey.counter, publicKey: new Uint8Array(passkey.publicKey) },
          expectedChallenge: challenge,
          expectedOrigin: this.origins,
          requireUserVerification: true,
          response: credential,
        })
      })

      if (!verified) {
        throw this.reject('wrong signature')
      }

      await this.passkeysRepository.setUsed(passkey.id, { counter: authenticationInfo.newCounter, isBackedUp: authenticationInfo.credentialBackedUp })

      return passkey.userId
    })
  }

  // The passkey a device created, not stored yet, with the challenge it answers.
  public async verifyRegistration(purpose: RegistrationPurpose, credential: PasskeyRegistration) {
    const { challenge, stored } = await this.takeChallenge(credential.response.clientDataJSON, purpose)
    const { registrationInfo } = await this.verify(async () => {
      return verifyRegistrationResponse({
        expectedRPID: this.rpId,
        expectedChallenge: challenge,
        expectedOrigin: this.origins,
        requireUserVerification: true,

        response: credential,
      })
    })

    if (registrationInfo === undefined || stored.userId === null) {
      throw this.reject('wrong attestation')
    }

    return {
      emailHash: stored.emailHash,
      passkey: {
        credentialId: registrationInfo.credential.id,
        userId: stored.userId,
        counter: registrationInfo.credential.counter,
        isBackedUp: registrationInfo.credentialBackedUp,
        publicKey: Buffer.from(registrationInfo.credential.publicKey),
        transports: credential.response.transports,
      },
    }
  }

}

export { PasskeyCeremoniesService }
