import { Buffer } from 'node:buffer'

import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'
import * as z from 'zod'

import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { emailCodeTable } from '../database/schema/email-code-table.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userIdentityTable } from '../database/schema/user-identity-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { createAuthClient } from '../testing/auth-client.ts'
import type { Flow } from '../testing/auth-client.ts'
import { it } from '../testing/database-test.ts'
import { createPasskeyDevice } from '../testing/passkey-device.ts'

import { AuthModule } from './auth.module.ts'
import { passkeyListSchema } from './auth-schema.ts'

const ALICE = 'alice@food.example'
const BOB = 'bob@food.example'
const PHOTO = '019b0f7e-0000-7000-8000-0000000d0041'
const RECIPE = '019b0f7e-0000-7000-8000-0000000d0043'
const UNUSED_PHOTO = '019b0f7e-0000-7000-8000-0000000d0042'
const PASSKEY_REJECTED = 'passkey-rejected'
const CODE_REJECTED = 'email-code-rejected'
const WRONG_CODE_ATTEMPTS = 5
const EMAILS_PER_HOUR = 5
const MINUTES_OVER_CODE_LIFETIME = 11

const otherCode = (code: string) => {
  return code === '000000' ? '000001' : '000000'
}

// What the API answers to a code of Alice.
const verify = async ({ send }: Pick<Awaited<ReturnType<typeof createAuthClient>>, 'send'>, code: string, flow: Flow = 'sign-up') => {
  const { body, status } = await send('POST', `/${flow}/passkey-options`, { payload: { ...(flow === 'sign-up' && { name: 'Test' }), code, email: ALICE } })

  return status === 200 ? 'accepted' : z.object({ code: z.string() }).parse(body).code
}

describe(AuthModule, () => {
  describe('sign-up', () => {
    it('should create an account and open a session', async ({ drizzleService }) => {
      expect.assertions(3)

      const { send, signUp } = await createAuthClient(drizzleService)
      const { userId, accessToken } = await signUp('Alice@Food.example', createPasskeyDevice())

      await expect(send('GET', '/me', { token: accessToken })).resolves.toMatchObject({ body: { id: userId, name: 'Test', email: ALICE }, status: 200 })
      await expect(send('GET', '/me')).resolves.toMatchObject({ status: 401 })
      await expect(drizzleService.database.select({ name: userIdentityTable.name, email: userIdentityTable.email }).from(userIdentityTable)
        .where(queryCondition(eq(userIdentityTable.userId, userId)))).resolves.toStrictEqual([{ name: 'Test', email: ALICE }])
    })

    it('should answer the same for an address with an account, and send no code to it', async ({ drizzleService }) => {
      expect.assertions(3)

      const { emails, sendCode, signUp } = await createAuthClient(drizzleService)

      await signUp(ALICE, createPasskeyDevice())

      const known = await sendCode('sign-up', ALICE)
      const unknown = await sendCode('sign-up', BOB)

      expect([known.status, known.body]).toStrictEqual([unknown.status, unknown.body])
      expect(emails.at(-2)?.to).toBe(ALICE)
      expect(emails.at(-2)?.text).not.toMatch(/\d{6}/u)
    })

    it('should refuse the passkey for another address than the verified one', async ({ drizzleService }) => {
      expect.assertions(1)

      const { challengeOf, send } = await createAuthClient(drizzleService)
      const credential = createPasskeyDevice().register(await challengeOf('sign-up', ALICE))

      await expect(send('POST', '/sign-up', { payload: { name: 'Test', credential, email: BOB } })).resolves.toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })

    it('should refuse a second account for an address', async ({ drizzleService }) => {
      expect.assertions(1)

      const { challengeOf, send, signUp } = await createAuthClient(drizzleService)
      const credential = createPasskeyDevice().register(await challengeOf('sign-up', ALICE))

      await signUp(ALICE, createPasskeyDevice())

      await expect(send('POST', '/sign-up', { payload: { name: 'Test', credential, email: ALICE } })).resolves.toMatchObject({ body: { code: 'account-exists' }, status: 409 })
    })

    it.for([
      { case: 'from another site', device: createPasskeyDevice({ origin: 'https://evil.example' }) },
      { case: 'without verification of the user', device: createPasskeyDevice({ isUserVerified: false }) },
    ])('should refuse a passkey created $case', async ({ device }, { drizzleService }) => {
      expect.assertions(1)

      const { challengeOf, send } = await createAuthClient(drizzleService)
      const credential = device.register(await challengeOf('sign-up', ALICE))

      await expect(send('POST', '/sign-up', { payload: { name: 'Test', credential, email: ALICE } })).resolves.toMatchObject({ body: { code: PASSKEY_REJECTED }, status: 403 })
    })
  })

  describe('guest', () => {
    it('should reach their own data only, without a name or an address', async ({ drizzleService }) => {
      expect.assertions(4)

      const { send, startAsGuest } = await createAuthClient(drizzleService)
      const guest = await startAsGuest()
      const other = await startAsGuest()

      await send('POST', '/me/recent-searches', { payload: { query: 'pancakes' }, token: guest.accessToken })

      expect(guest.isGuest).toBe(true)
      await expect(send('GET', '/me', { token: guest.accessToken })).resolves.toMatchObject({ body: { id: guest.userId, name: null, email: null }, status: 200 })
      await expect(send('GET', '/me/recent-searches', { token: guest.accessToken })).resolves.toMatchObject({ body: { queries: ['pancakes'] } })
      await expect(send('GET', '/me/recent-searches', { token: other.accessToken })).resolves.toMatchObject({ body: { queries: [] } })
    })

    it('should keep their data once they create an account, which closes the session of the guest', async ({ drizzleService }) => {
      expect.assertions(5)

      const { refresh, send, signIn, signUp, startAsGuest } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()
      const guest = await startAsGuest()

      await send('POST', '/me/recent-searches', { payload: { query: 'pancakes' }, token: guest.accessToken })

      const alice = await signUp(ALICE, device, guest.accessToken)

      expect(alice).toMatchObject({ userId: guest.userId, isGuest: false })
      await expect(send('GET', '/me/recent-searches', { token: alice.accessToken })).resolves.toMatchObject({ body: { queries: ['pancakes'] } })
      await expect(send('GET', '/me', { token: guest.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(refresh(guest.refreshToken)).resolves.toMatchObject({ status: 401 })
      await expect(signIn(device)).resolves.toMatchObject({ body: { userId: guest.userId, isGuest: false } })
    })

    it('should create one account at most', async ({ drizzleService }) => {
      expect.assertions(1)

      const { challengeOf, send, signUp, startAsGuest } = await createAuthClient(drizzleService)
      const { accessToken } = await startAsGuest()
      const credential = createPasskeyDevice().register(await challengeOf('sign-up', BOB, accessToken))

      await signUp(ALICE, createPasskeyDevice(), accessToken)

      await expect(send('POST', '/sign-up', { payload: { name: 'Test', credential, email: BOB } })).resolves.toMatchObject({ body: { code: 'account-exists' }, status: 409 })
    })

    it('should leave the data of an account to it when it creates another one', async ({ drizzleService }) => {
      expect.assertions(1)

      const { signUp } = await createAuthClient(drizzleService)
      const alice = await signUp(ALICE, createPasskeyDevice())

      await expect(signUp(BOB, createPasskeyDevice(), alice.accessToken)).resolves.not.toMatchObject({ userId: alice.userId })
    })
  })

  describe('email codes', () => {
    it('should accept a code once', async ({ drizzleService }) => {
      expect.assertions(2)

      const client = await createAuthClient(drizzleService)

      await client.sendCode('sign-up', ALICE)

      await expect(verify(client, client.lastCode())).resolves.toBe('accepted')
      await expect(verify(client, client.lastCode())).resolves.toBe(CODE_REJECTED)
    })

    it('should refuse the right code after 5 wrong ones', async ({ drizzleService }) => {
      expect.assertions(6)

      const client = await createAuthClient(drizzleService)

      await client.sendCode('sign-up', ALICE)

      for (let attempt = 0; attempt < WRONG_CODE_ATTEMPTS; attempt += 1) {
        // eslint-disable-next-line no-await-in-loop -- An attempt counts once the previous one is answered.
        await expect(verify(client, otherCode(client.lastCode()))).resolves.toBe(CODE_REJECTED)
      }

      await expect(verify(client, client.lastCode())).resolves.toBe(CODE_REJECTED)
    })

    it('should refuse a code replaced by another one', async ({ drizzleService }) => {
      expect.assertions(2)

      const client = await createAuthClient(drizzleService)

      await client.sendCode('sign-up', ALICE)

      const replaced = client.lastCode()

      await client.sendCode('sign-up', ALICE)

      await expect(verify(client, replaced)).resolves.toBe(CODE_REJECTED)
      await expect(verify(client, client.lastCode())).resolves.toBe('accepted')
    })

    it('should refuse a code after 10 minutes', async ({ drizzleService }) => {
      expect.assertions(1)

      const client = await createAuthClient(drizzleService)

      await client.sendCode('sign-up', ALICE)
      await drizzleService.database.update(emailCodeTable).set(updateSet(emailCodeTable, { createdAt: Temporal.Now.instant().subtract({ minutes: MINUTES_OVER_CODE_LIFETIME }) }))
        .where(queryCondition(eq(emailCodeTable.purpose, 'SIGN_UP')))

      await expect(verify(client, client.lastCode())).resolves.toBe(CODE_REJECTED)
    })

    it('should refuse a sign-up code to recover the account', async ({ drizzleService }) => {
      expect.assertions(1)

      const client = await createAuthClient(drizzleService)

      await client.sendCode('sign-up', ALICE)

      await expect(verify(client, client.lastCode(), 'account-recovery')).resolves.toBe(CODE_REJECTED)
    })

    it('should send 5 emails an hour to an address at most, whatever they are for', async ({ drizzleService }) => {
      expect.assertions(3)

      const { emails, sendCode } = await createAuthClient(drizzleService)

      for (let sent = 0; sent < EMAILS_PER_HOUR; sent += 1) {
        // eslint-disable-next-line no-await-in-loop -- The transaction of the test has one connection.
        await sendCode(sent === 0 ? 'account-recovery' : 'sign-up', ALICE)
      }

      await expect(sendCode('sign-up', ALICE)).resolves.toMatchObject({ body: { code: 'too-many-email-codes' }, status: 429 })
      await expect(sendCode('sign-up', BOB)).resolves.toMatchObject({ status: 202 })
      expect(emails).toHaveLength(EMAILS_PER_HOUR + 1)
    })
  })

  describe('two accounts', () => {
    it('should keep the data of each account apart', async ({ drizzleService }) => {
      expect.assertions(2)

      const { send, signUp } = await createAuthClient(drizzleService)
      const alice = await signUp(ALICE, createPasskeyDevice())
      const bob = await signUp(BOB, createPasskeyDevice())

      await send('POST', '/me/recent-searches', { payload: { query: 'pancakes' }, token: alice.accessToken })

      await expect(send('GET', '/me/recent-searches', { token: alice.accessToken })).resolves.toMatchObject({ body: { queries: ['pancakes'] } })
      await expect(send('GET', '/me/recent-searches', { token: bob.accessToken })).resolves.toMatchObject({ body: { queries: [] } })
    })

    it('should let a user see and delete their own passkeys only', async ({ drizzleService }) => {
      expect.assertions(4)

      const { send, signIn, signUp } = await createAuthClient(drizzleService)
      const device = createPasskeyDevice()
      const alice = await signUp(ALICE, device)
      const bob = await signUp(BOB, createPasskeyDevice())
      const { body } = await send('GET', '/me/passkeys', { token: alice.accessToken })
      const { items } = passkeyListSchema.parse(body)

      expect(items).toHaveLength(1)

      const url = `/me/passkeys/${items[0]?.id ?? ''}`

      await expect(send('DELETE', url, { token: bob.accessToken })).resolves.toMatchObject({ status: 404 })
      await expect(send('DELETE', url, { token: alice.accessToken })).resolves.toMatchObject({ status: 204 })
      await expect(signIn(device)).resolves.toMatchObject({ status: 403 })
    })
  })

  describe('account deletion', () => {
    it('should delete the identity and the sessions of the caller, and free the address', async ({ drizzleService }) => {
      expect.assertions(5)

      const { send, signUp } = await createAuthClient(drizzleService)
      const alice = await signUp(ALICE, createPasskeyDevice())
      const bob = await signUp(BOB, createPasskeyDevice())

      await expect(send('DELETE', '/me', { token: alice.accessToken })).resolves.toMatchObject({ status: 204 })
      await expect(send('GET', '/me', { token: alice.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(send('GET', '/me', { token: bob.accessToken })).resolves.toMatchObject({ status: 200 })
      // The recipes of the user reference this row.
      await expect(drizzleService.database.select({ id: userTable.id }).from(userTable)
        .where(queryCondition(eq(userTable.id, alice.userId)))).resolves.toHaveLength(1)
      await expect(signUp(ALICE, createPasskeyDevice())).resolves.not.toMatchObject({ userId: alice.userId })
    })

    it('should keep the recipes of the caller with their photos and the ratings without remark, and delete the other photos', async ({ drizzleService }) => {
      expect.assertions(3)

      const { database } = drizzleService
      const { send, signUp } = await createAuthClient(drizzleService)
      const { userId, accessToken } = await signUp(ALICE, createPasskeyDevice())
      const jpeg = Buffer.from('jpeg')

      await database.insert(dishTypeTable).values(insertValues(dishTypeTable, { code: 'AUTH_MAIN', label: 'Main course', rank: 920 }))
      await database.insert(photoTable).values(insertValues(photoTable, [PHOTO, UNUSED_PHOTO].map((id) => {
        return { createdByUserId: userId, id, large: jpeg, small: jpeg }
      })))
      await database.insert(recipeTable).values(insertValues(recipeTable, { createdByUserId: userId, id: RECIPE, photoId: PHOTO, difficulty: 1, dishTypeCode: 'AUTH_MAIN', servings: 4, title: 'Pancakes' }))
      await database.insert(recipeRatingTable).values(insertValues(recipeRatingTable, { recipeId: RECIPE, userId, changedAt: Temporal.Now.instant(), remark: 'Less salt', value: 4 }))
      await send('DELETE', '/me', { token: accessToken })

      await expect(database.select({ photoId: recipeTable.photoId }).from(recipeTable)
        .where(queryCondition(eq(recipeTable.createdByUserId, userId)))).resolves.toStrictEqual([{ photoId: PHOTO }])
      await expect(database.select({ id: photoTable.id }).from(photoTable)
        .where(queryCondition(eq(photoTable.createdByUserId, userId)))).resolves.toStrictEqual([{ id: PHOTO }])
      await expect(database.select({ remark: recipeRatingTable.remark, value: recipeRatingTable.value }).from(recipeRatingTable)
        .where(queryCondition(eq(recipeRatingTable.userId, userId)))).resolves.toStrictEqual([{ remark: null, value: 4 }])
    })
  })
})
