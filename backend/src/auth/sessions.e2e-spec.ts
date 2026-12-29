import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { passkeyChallengeTable } from '../database/schema/passkey-challenge-table.ts'
import { userSessionTable } from '../database/schema/user-session-table.ts'
import { createAuthClient } from '../testing/auth-client.ts'
import { it } from '../testing/database-test.ts'
import { createPasskeyDevice } from '../testing/passkey-device.ts'

import { createRecoveredAccountEmail } from './auth-emails.ts'
import { sessionTokensSchema } from './auth-schema.ts'
import { SessionsController } from './sessions.controller.ts'

const ALICE = 'alice@food.example'
const PASSKEY_REJECTED = 'passkey-rejected'
const REQUESTS_PER_MINUTE = 30
const LONG_AGO = Temporal.Instant.from('2020-01-01T00:00:00Z')

describe(SessionsController, () => {
  describe('sign-in', () => {
    it('should open a session with the passkey of the account', async ({ drizzleService }) => {
      expect.assertions(1)

      const { signIn, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()
      const { userId } = await signUp(ALICE, device)

      await expect(signIn(device)).resolves.toMatchObject({ body: { userId }, status: 201 })
    })

    it('should refuse a response sent twice', async ({ drizzleService }) => {
      expect.assertions(2)

      const { send, signInChallenge, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()

      await signUp(ALICE, device)

      const payload = { credential: device.authenticate(await signInChallenge()) }

      await expect(send('POST', '/sessions', { payload })).resolves.toMatchObject({ status: 201 })
      await expect(send('POST', '/sessions', { payload })).resolves.toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })

    it('should limit the requests of an address to a route', async ({ drizzleService }) => {
      expect.assertions(3)

      const { refresh, send, signInChallenge } = await createAuthClient(drizzleService)

      for (let sent = 0; sent < REQUESTS_PER_MINUTE; sent += 1) {
        // eslint-disable-next-line no-await-in-loop -- The transaction of the test has one connection.
        await signInChallenge()
      }

      const refused = await send('POST', '/sessions/passkey-options')

      expect(refused).toMatchObject({ body: { title: 'Too Many Requests' }, status: 429 })
      expect(refused.headers['retry-after']).toBeDefined()
      await expect(refresh('unknown')).resolves.not.toMatchObject({ status: 429 })
    })

    it('should refuse an unknown passkey', async ({ drizzleService }) => {
      expect.assertions(1)

      const { signIn } = await createAuthClient(drizzleService)

      await expect(signIn(createPasskeyDevice())).resolves.toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })

    it('should refuse the signature of another key', async ({ drizzleService }) => {
      expect.assertions(1)

      const { send, signInChallenge, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()

      await signUp(ALICE, device)

      const challenge = await signInChallenge()
      const { id, rawId } = device.authenticate(challenge)
      const credential = { ...createPasskeyDevice().authenticate(challenge), id, rawId }

      await expect(send('POST', '/sessions', { payload: { credential } })).resolves.toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })

    it('should refuse an expired challenge, and one created to register a passkey', async ({ drizzleService }) => {
      expect.assertions(2)

      const { challengeOf, send, signInChallenge, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()

      await signUp(ALICE, device)

      const registration = device.authenticate(await challengeOf('account-recovery', ALICE))

      await expect(send('POST', '/sessions', { payload: { credential: registration } })).resolves.toMatchObject({ status: 403 })

      const expired = device.authenticate(await signInChallenge())

      await drizzleService.database.update(passkeyChallengeTable).set(updateSet(passkeyChallengeTable, { expiresAt: LONG_AGO }))
        .where(queryCondition(eq(passkeyChallengeTable.purpose, 'AUTHENTICATION')))

      await expect(send('POST', '/sessions', { payload: { credential: expired } })).resolves.toMatchObject({ status: 403 })
    })

    it('should refuse unreadable client data', async ({ drizzleService }) => {
      expect.assertions(1)

      const { send, signInChallenge } = await createAuthClient(drizzleService)
      const credential = createPasskeyDevice().authenticate(await signInChallenge())

      await expect(send('POST', '/sessions', { payload: { credential: { ...credential, response: { ...credential.response, clientDataJSON: 'AAAA' } } } })).resolves
        .toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })
  })

  describe('sessions', () => {
    it('should replace both tokens at each refresh', async ({ drizzleService }) => {
      expect.assertions(3)

      const { refresh, send, signUp } = await createAuthClient(drizzleService)
      const first = await signUp(ALICE, createPasskeyDevice())
      const { body } = await refresh(first.refreshToken)
      const second = sessionTokensSchema.parse(body)

      await expect(send('GET', '/me', { token: second.accessToken })).resolves.toMatchObject({ status: 200 })
      await expect(send('GET', '/me', { token: first.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(send('GET', '/me', { token: second.refreshToken })).resolves.toMatchObject({ status: 401 })
    })

    it('should accept the replaced refresh token, then close the session for an older one', async ({ drizzleService }) => {
      expect.assertions(4)

      const { refresh, send, signUp } = await createAuthClient(drizzleService)
      const first = await signUp(ALICE, createPasskeyDevice())
      const { body } = await refresh(first.refreshToken)
      const lost = sessionTokensSchema.parse(body)
      const retried = await refresh(first.refreshToken)

      expect(retried.status).toBe(200)

      const { accessToken } = sessionTokensSchema.parse(retried.body)
      const refused = await refresh(lost.refreshToken)

      expect(refused).toMatchObject({ body: { code: 'authentication-required' }, status: 401 })
      expect(refused.headers['www-authenticate']).toBe('Bearer error="invalid_token"')
      await expect(send('GET', '/me', { token: accessToken })).resolves.toMatchObject({ status: 401 })
    })

    it('should refuse an expired access token, and an expired session', async ({ drizzleService }) => {
      expect.assertions(3)

      const { refresh, send, signUp } = await createAuthClient(drizzleService)
      const { userId, accessToken, refreshToken } = await signUp(ALICE, createPasskeyDevice())

      await drizzleService.database.update(userSessionTable).set(updateSet(userSessionTable, { accessTokenExpiresAt: LONG_AGO }))
        .where(queryCondition(eq(userSessionTable.userId, userId)))

      await expect(send('GET', '/me', { token: accessToken })).resolves.toMatchObject({ status: 401 })

      const refreshed = await refresh(refreshToken)

      expect(refreshed.status).toBe(200)

      await drizzleService.database.update(userSessionTable).set(updateSet(userSessionTable, { expiresAt: LONG_AGO }))
        .where(queryCondition(eq(userSessionTable.userId, userId)))

      await expect(refresh(sessionTokensSchema.parse(refreshed.body).refreshToken)).resolves.toMatchObject({ status: 401 })
    })

    it('should not extend a session over a year', async ({ drizzleService }) => {
      expect.assertions(1)

      const { refresh, signUp } = await createAuthClient(drizzleService)
      const { userId, refreshToken } = await signUp(ALICE, createPasskeyDevice())
      const startedAt = Temporal.Now.instant().subtract({ hours: 8_640 })
        .round('second')

      await drizzleService.database.update(userSessionTable).set(updateSet(userSessionTable, { createdAt: startedAt }))
        .where(queryCondition(eq(userSessionTable.userId, userId)))
      await refresh(refreshToken)

      const [session] = await drizzleService.database.select({ expiresAt: userSessionTable.expiresAt }).from(userSessionTable)

      expect(session?.expiresAt.toString()).toBe(startedAt.add({ hours: 8_760 }).toString())
    })

    it('should keep the session of a guest open a year after each refresh', async ({ drizzleService }) => {
      expect.assertions(2)

      const { refresh, startAsGuest } = await createAuthClient(drizzleService)
      const { userId, refreshToken } = await startAsGuest()

      await drizzleService.database.update(userSessionTable).set(updateSet(userSessionTable, { createdAt: LONG_AGO, expiresAt: Temporal.Now.instant().add({ hours: 1 }) }))
        .where(queryCondition(eq(userSessionTable.userId, userId)))

      const { body } = await refresh(refreshToken)
      const [session] = await drizzleService.database.select({ expiresAt: userSessionTable.expiresAt }).from(userSessionTable)

      expect(sessionTokensSchema.parse(body).isGuest).toBe(true)
      expect(session?.expiresAt.since(Temporal.Now.instant()).total('hours')).toBeCloseTo(8_760, 0)
    })

    it('should close the current session, or the others', async ({ drizzleService }) => {
      expect.assertions(5)

      const { send, signIn, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()
      const phone = await signUp(ALICE, device)
      const { body } = await signIn(device)
      const tablet = sessionTokensSchema.parse(body)

      await expect(send('DELETE', '/sessions', { token: phone.accessToken })).resolves.toMatchObject({ status: 204 })
      await expect(send('GET', '/me', { token: tablet.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(send('GET', '/me', { token: phone.accessToken })).resolves.toMatchObject({ status: 200 })
      await expect(send('DELETE', '/sessions/current', { token: phone.accessToken })).resolves.toMatchObject({ status: 204 })
      await expect(send('GET', '/me', { token: phone.accessToken })).resolves.toMatchObject({ status: 401 })
    })
  })

  describe('account recovery', () => {
    it('should add a passkey, close the other sessions and tell the owner', async ({ drizzleService }) => {
      expect.assertions(4)

      const { challengeOf, emails, send, signIn, signUp } = await createAuthClient(drizzleService)
      const lost = await signUp(ALICE, createPasskeyDevice())
      const device = createPasskeyDevice()
      const credential = device.register(await challengeOf('account-recovery', ALICE))

      await expect(send('POST', '/account-recovery', { payload: { credential } })).resolves.toMatchObject({ body: { userId: lost.userId }, status: 201 })
      await expect(send('GET', '/me', { token: lost.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(signIn(device)).resolves.toMatchObject({ body: { userId: lost.userId }, status: 201 })
      expect(emails.at(-1)).toStrictEqual(createRecoveredAccountEmail(ALICE))
    })

    it('should answer the same for an address without an account, and send no code to it', async ({ drizzleService }) => {
      expect.assertions(2)

      const { emails, sendCode } = await createAuthClient(drizzleService)

      await expect(sendCode('account-recovery', ALICE)).resolves.toMatchObject({ body: undefined, status: 202 })
      expect(emails.at(-1)?.text).not.toMatch(/\d{6}/u)
    })
  })
})
