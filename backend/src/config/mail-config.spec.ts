import { describe, expect, it, vi } from 'vitest'

import { getMailConfig } from './mail-config.ts'

describe(getMailConfig, () => {
  it.for(['MAIL_FROM', 'SMTP_URL'])('should require %s outside development', (name) => {
    vi.stubEnv('MAIL_FROM', 'Food <food@food.example>')
    // cspell:words smtps
    vi.stubEnv('SMTP_URL', 'smtps://smtp.food.example')
    vi.stubEnv(name, undefined)

    expect(() => {
      return getMailConfig('production')
    }).toThrow(name)
  })

  it('should need no server in development', () => {
    vi.stubEnv('SMTP_URL', undefined)

    expect(getMailConfig('development').smtpUrl).toBeUndefined()
  })
})
