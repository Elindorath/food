import { describe, expect, it, vi } from 'vitest'

import { getAuthConfig } from './auth-config.ts'

const USER_ID = '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f'
const KEY_LENGTH = 32
const KEY = Uint8Array.from({ length: KEY_LENGTH })
const ORIGINS = ['https://food.example', 'android:apk-key-hash:abc']

const encode = (key: Uint8Array) => {
  return key.toBase64({ alphabet: 'base64url', omitPadding: true })
}

const stubVariables = () => {
  vi.stubEnv('ADMIN_EMAILS', undefined)
  vi.stubEnv('DEV_SESSION_USER_ID', undefined)
  vi.stubEnv('EMAIL_CODE_KEY', encode(KEY))
  vi.stubEnv('PASSKEY_ORIGINS', ORIGINS.join(', '))
  vi.stubEnv('PASSKEY_RP_ID', 'food.example')
}

describe(getAuthConfig, () => {
  it('should read the passkey domain, its origins and the key of the codes', () => {
    stubVariables()

    expect(getAuthConfig('production')).toStrictEqual({
      developmentSessionUserId: undefined,
      passkeyRpId: 'food.example',
      adminEmails: [],
      emailCodeKey: KEY,
      passkeyOrigins: ORIGINS,
    })
  })

  it.for(['EMAIL_CODE_KEY', 'PASSKEY_ORIGINS', 'PASSKEY_RP_ID'])('should require %s outside development', (name) => {
    stubVariables()
    vi.stubEnv(name, undefined)

    expect(() => {
      return getAuthConfig('production')
    }).toThrow(name)
  })

  it('should read the addresses of the administrators in lower case', () => {
    stubVariables()
    vi.stubEnv('ADMIN_EMAILS', 'Alice@Food.example, bob@food.example')

    expect(getAuthConfig('production').adminEmails).toStrictEqual(['alice@food.example', 'bob@food.example'])
  })

  it('should have a key of its own in development', () => {
    stubVariables()
    vi.stubEnv('EMAIL_CODE_KEY', undefined)

    expect(getAuthConfig('development').emailCodeKey).toHaveLength(KEY_LENGTH)
  })

  it('should have passkeys of localhost in development', () => {
    stubVariables()
    vi.stubEnv('PASSKEY_ORIGINS', undefined)
    vi.stubEnv('PASSKEY_RP_ID', undefined)

    // eslint-disable-next-line unicorn/string-content -- Never leaves the computer of the developer.
    expect(getAuthConfig('development')).toMatchObject({ passkeyRpId: 'localhost', passkeyOrigins: ['http://localhost'] })
  })

  it('should refuse a key of another length', () => {
    stubVariables()
    vi.stubEnv('EMAIL_CODE_KEY', encode(new Uint8Array(1)))

    expect(() => {
      return getAuthConfig('production')
    }).toThrow('EMAIL_CODE_KEY')
  })

  it('should read the dev session user in development', () => {
    stubVariables()
    vi.stubEnv('DEV_SESSION_USER_ID', USER_ID)

    expect(getAuthConfig('development').developmentSessionUserId).toBe(USER_ID)
  })

  it.for(['production', 'staging'])('should refuse DEV_SESSION_USER_ID in %s', (environment) => {
    stubVariables()
    vi.stubEnv('DEV_SESSION_USER_ID', USER_ID)

    expect(() => {
      return getAuthConfig(environment)
    }).toThrow('DEV_SESSION_USER_ID')
  })

  it('should refuse a dev session user that is not a UUID', () => {
    stubVariables()
    vi.stubEnv('DEV_SESSION_USER_ID', 'alice')

    expect(() => {
      return getAuthConfig('development')
    }).toThrow('UUID')
  })
})
