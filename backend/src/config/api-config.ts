import * as z from 'zod'

import { readEnvironment } from './environment.ts'

const CURSOR_KEY_LENGTH = 32

export type ApiConfig = ReturnType<typeof getApiConfig>

export const getApiConfig = () => {
  const environment = readEnvironment({
    API_CURSOR_KEYS: z.string().default(''),
  })

  return {
    cursorKeys: parseCursorKeys(environment.API_CURSOR_KEYS),
  }
}

// `API_CURSOR_KEYS`: comma-separated base64url AES-256 keys. The first encrypts cursors, every key decrypts them.
const parseCursorKeys = (value: string) => {
  return value.split(',')
    .map((key) => {
      return key.trim()
    })
    .filter((key) => {
      return key !== ''
    })
    .map((key) => {
      const bytes = Uint8Array.fromBase64(key, { alphabet: 'base64url' })

      if (bytes.length !== CURSOR_KEY_LENGTH) {
        throw new Error(`API_CURSOR_KEYS: each key must be ${CURSOR_KEY_LENGTH} bytes encoded in base64url`)
      }

      return bytes
    })
}
