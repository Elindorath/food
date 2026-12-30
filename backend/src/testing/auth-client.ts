import { assert } from 'vitest'
import * as z from 'zod'

import { sessionTokensSchema } from '../auth/auth-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'

import { createAuthApp } from './create-auth-app.ts'

import type { createPasskeyDevice } from './passkey-device.ts'

type Device = ReturnType<typeof createPasskeyDevice>
type Flow = 'account-recovery' | 'sign-up'
type Method = typeof METHODS[number]
type SendOptions = { ifMatch?: string; payload?: object; token?: string | undefined; }

const METHODS = ['DELETE', 'GET', 'PATCH', 'POST'] as const
const optionsSchema = z.object({ challenge: z.string() })

// The app as its client uses it.
const createAuthClient = async (drizzleService: DrizzleService) => {
  const { app, emails } = await createAuthApp(drizzleService)

  const send = createSender(app)

  const sendCode = async (flow: Flow, email: string) => {
    return send('POST', `/${flow}/email-code`, { payload: { email } })
  }

  const lastCode = () => {
    const code = (/\d{6}/u).exec(emails.at(-1)?.text ?? '')?.[0]

    assert(code !== undefined)

    return code
  }

  // The challenge to register a passkey, once the address is verified.
  const challengeOf = async (flow: Flow, email: string, token?: string) => {
    await sendCode(flow, email)

    const { body } = await send('POST', `/${flow}/passkey-options`, { payload: { ...(flow === 'sign-up' && { name: 'Test' }), code: lastCode(), email }, token })

    return optionsSchema.parse(body).challenge
  }

  // `token` is that of the guest who creates the account.
  const signUp = async (email: string, device: Device, token?: string) => {
    const credential = device.register(await challengeOf('sign-up', email, token))
    const { body } = await send('POST', '/sign-up', { payload: { name: 'Test', credential, email } })

    return sessionTokensSchema.parse(body)
  }

  const signInChallenge = async () => {
    const { body } = await send('POST', '/sessions/passkey-options')

    return optionsSchema.parse(body).challenge
  }

  const signIn = async (device: Device) => {
    return send('POST', '/sessions', { payload: { credential: device.authenticate(await signInChallenge()) } })
  }

  const refresh = async (refreshToken: string) => {
    return send('POST', '/sessions/refresh', { payload: { refreshToken } })
  }

  return {
    app,
    challengeOf,
    emails,
    lastCode,
    refresh,
    send,
    sendCode,
    signIn,
    signInChallenge,
    signUp,
    startAsGuest: async () => {
      const { body } = await send('POST', '/sessions/guest')

      return sessionTokensSchema.parse(body)
    },
  }
}

const createSender = (app: Awaited<ReturnType<typeof createAuthApp>>['app']) => {
  return async (method: Method, url: string, { ifMatch, payload, token }: SendOptions = {}) => {
    const response = await app.inject({
      headers: {
        ...(token !== undefined && { authorization: `Bearer ${token}` }),
        ...(ifMatch !== undefined && { 'if-match': ifMatch }),
        ...(method === 'PATCH' && { 'content-type': 'application/merge-patch+json' }),
      },
      method,
      url,
      ...(payload !== undefined && { payload }),
    })

    return { body: response.body === '' ? undefined : response.json<unknown>(), headers: response.headers, status: response.statusCode }
  }
}

export { createAuthClient, METHODS }
export type { Flow, Method, SendOptions }
