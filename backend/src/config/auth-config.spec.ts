import { describe, expect, it, vi } from 'vitest'

import { getAuthConfig } from './auth-config.ts'

const USER_ID = '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f'

describe(getAuthConfig, () => {
  it.for(['development', 'production'])('should have no dev session user when DEV_SESSION_USER_ID is not set in %s', (environment) => {
    vi.stubEnv('DEV_SESSION_USER_ID', undefined)

    expect(getAuthConfig(environment).developmentSessionUserId).toBeUndefined()
  })

  it('should read the dev session user in development', () => {
    vi.stubEnv('DEV_SESSION_USER_ID', USER_ID)

    expect(getAuthConfig('development').developmentSessionUserId).toBe(USER_ID)
  })

  it.for(['production', 'staging'])('should refuse DEV_SESSION_USER_ID in %s', (environment) => {
    vi.stubEnv('DEV_SESSION_USER_ID', USER_ID)

    expect(() => {
      return getAuthConfig(environment)
    }).toThrow('DEV_SESSION_USER_ID')
  })

  it('should refuse a dev session user that is not a UUID', () => {
    vi.stubEnv('DEV_SESSION_USER_ID', 'alice')

    expect(() => {
      return getAuthConfig('development')
    }).toThrow('UUID')
  })
})
