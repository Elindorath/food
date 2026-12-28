import { describe, expect, it, vi } from 'vitest'

import { getMailConfig } from './mail-config.ts'

const stubCloudflare = () => {
  vi.stubEnv('MAIL_FROM', 'Food <food@food.example>')
  vi.stubEnv('CLOUDFLARE_EMAIL_ACCOUNT_ID', 'account')
  vi.stubEnv('CLOUDFLARE_EMAIL_API_TOKEN', 'token')
}

const stubServer = () => {
  vi.stubEnv('MAIL_FROM', 'Food <food@food.example>')
  // cspell:words smtps
  vi.stubEnv('SMTP_URL', 'smtps://smtp.food.example')
}

describe(getMailConfig, () => {
  it.for(['MAIL_FROM', 'SMTP_URL'])('should require %s outside development', (name) => {
    stubServer()
    vi.stubEnv(name, undefined)

    expect(() => {
      return getMailConfig('production')
    }).toThrow(name)
  })

  it('should need no server in development', () => {
    vi.stubEnv('SMTP_URL', undefined)

    expect(getMailConfig('development').smtpUrl).toBeUndefined()
  })

  it('should accept the Cloudflare API in place of a server', () => {
    stubCloudflare()

    expect(getMailConfig('production').cloudflare).toStrictEqual({ accountId: 'account', apiToken: 'token' })
  })

  it('should refuse the Cloudflare API without its token', () => {
    stubCloudflare()
    vi.stubEnv('CLOUDFLARE_EMAIL_API_TOKEN', undefined)

    expect(() => {
      return getMailConfig('production')
    }).toThrow('CLOUDFLARE_EMAIL_API_TOKEN')
  })

  it('should refuse a server and the Cloudflare API together', () => {
    stubServer()
    stubCloudflare()

    expect(() => {
      return getMailConfig('production')
    }).toThrow('exclude each other')
  })
})
