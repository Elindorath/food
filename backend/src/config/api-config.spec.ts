import { randomBytes } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import { getApiConfig } from './api-config.ts'

const toKey = (length: number) => {
  return randomBytes(length).toBase64({ alphabet: 'base64url', omitPadding: true })
}

describe(getApiConfig, () => {
  it('should have no cursor key when API_CURSOR_KEYS is not set', () => {
    vi.stubEnv('API_CURSOR_KEYS', undefined)

    expect(getApiConfig().cursorKeys).toStrictEqual([])
  })

  it('should read the keys in order', () => {
    const [first, second] = [toKey(32), toKey(32)]

    vi.stubEnv('API_CURSOR_KEYS', `${first}, ${second}`)

    expect(getApiConfig().cursorKeys.map((key) => {
      return key.toBase64({ alphabet: 'base64url', omitPadding: true })
    })).toStrictEqual([first, second])
  })

  it('should refuse a key that is not 32 bytes long', () => {
    vi.stubEnv('API_CURSOR_KEYS', toKey(16))

    expect(() => {
      return getApiConfig()
    }).toThrow('API_CURSOR_KEYS')
  })

  it('should trust no proxy by default', () => {
    vi.stubEnv('API_TRUSTED_PROXIES', undefined)

    expect(getApiConfig().trustedProxies).toBeUndefined()
  })
})
