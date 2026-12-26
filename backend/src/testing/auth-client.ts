import { assert } from 'vitest'
import * as z from 'zod'

import { sessionTokensSchema } from '../auth/auth-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'

import { createAuthApp } from './create-auth-app.ts'

import type { createPasskeyDevice } from './passkey-device.ts'

type Device = ReturnType<typeof createPasskeyDevice>
type Flow = 'account-recovery' | 'sign-up'

const optionsSchema = z.object({ challenge: z.string() })

// The app as its client uses it.
const createAuthClient = async (drizzleService: DrizzleService) => {
  const { app, emails } = await createAuthApp(drizzleService)

  const send = async (method: 'DELETE' | 'GET' | 'POST', url: string, { payload, token }: { payload?: object; token?: string; } = {}) => {
    const response = await app.inject({
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
      method,
      url,
      ...(payload !== undefined && { payload }),
    })

    return { body: response.body === '' ? undefined : response.json<unknown>(), headers: response.headers, status: response.statusCode }
  }

  const sendCode = async (flow: Flow, email: string) => {
    return send('POST', `/${flow}/email-code`, { payload: { email } })
  }

  const lastCode = () => {
    const code = (/\d{6}/u).exec(emails.at(-1)?.text ?? '')?.[0]

    assert(code !== undefined)

    return code
  }

  // The challenge to register a passkey, once the address is verified.
  const challengeOf = async (flow: Flow, email: string) => {
    await sendCode(flow, email)

    const { body } = await send('POST', `/${flow}/passkey-options`, { payload: { ...(flow === 'sign-up' && { name: 'Test' }), code: lastCode(), email } })

    return optionsSchema.parse(body).challenge
  }

  const signUp = async (email: string, device: Device) => {
    const credential = device.register(await challengeOf('sign-up', email))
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

  return { challengeOf, emails, lastCode, refresh, send, sendCode, signIn, signInChallenge, signUp }
}

export { createAuthClient }
export type { Flow }
