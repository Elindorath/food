import { randomBytes } from 'node:crypto'

import * as z from 'zod'

import { readEnvironment } from './environment.ts'

const DEVELOPMENT = 'development'
const EMAIL_CODE_KEY_LENGTH = 32

export type AuthConfig = ReturnType<typeof getAuthConfig>

export const getAuthConfig = (environment: string) => {
  const isDevelopment = environment === DEVELOPMENT
  const { DEV_SESSION_USER_ID: developmentSessionUserId, ...variables } = readEnvironment({
    // The user a request without token acts as. Refused outside development.
    DEV_SESSION_USER_ID: z.uuid().optional(),
    PASSKEY_RP_ID: isDevelopment ? z.string().default('localhost') : z.string(),
    // Addresses of the accounts that may use the administration, comma-separated. Empty for none.
    ADMIN_EMAILS: z.string().default(''),
    // The three below have a value of their own in development only.
    EMAIL_CODE_KEY: isDevelopment ? z.string().optional() : z.string(),
    // eslint-disable-next-line unicorn/string-content -- Never leaves the computer of the developer.
    PASSKEY_ORIGINS: isDevelopment ? z.string().default('http://localhost') : z.string(),
  })

  if (developmentSessionUserId !== undefined && !isDevelopment) {
    throw new Error(`DEV_SESSION_USER_ID is only allowed when ENV=${DEVELOPMENT}`)
  }

  return {
    developmentSessionUserId,
    passkeyRpId: variables.PASSKEY_RP_ID,
    adminEmails: parseList(variables.ADMIN_EMAILS.toLowerCase()),
    // Without a key, the codes sent before a restart are refused after it.
    emailCodeKey: variables.EMAIL_CODE_KEY === undefined ? new Uint8Array(randomBytes(EMAIL_CODE_KEY_LENGTH)) : parseEmailCodeKey(variables.EMAIL_CODE_KEY),
    passkeyOrigins: parseList(variables.PASSKEY_ORIGINS),
  }
}

const parseEmailCodeKey = (value: string) => {
  const bytes = Uint8Array.fromBase64(value, { alphabet: 'base64url' })

  if (bytes.length !== EMAIL_CODE_KEY_LENGTH) {
    throw new Error(`EMAIL_CODE_KEY must be ${EMAIL_CODE_KEY_LENGTH} bytes encoded in base64url`)
  }

  return bytes
}

// The values of a comma-separated variable. In `PASSKEY_ORIGINS`: `https://<rpID>` for iOS and `android:apk-key-hash:<hash>` for each Android certificate.
const parseList = (value: string) => {
  return value.split(',')
    .map((item) => {
      return item.trim()
    })
    .filter((item) => {
      return item !== ''
    })
}
