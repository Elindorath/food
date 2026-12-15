import { Buffer } from 'node:buffer'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TAG_LENGTH = 16

// `undefined` when the key does not decrypt the cursor: altered, forged, or encrypted with another key.
const decipherCursor = (cursor: string, key: Uint8Array): unknown => {
  try {
    const bytes = Uint8Array.fromBase64(cursor, { alphabet: 'base64url' })
    const decipher = createDecipheriv(ALGORITHM, key, bytes.subarray(0, IV_LENGTH))

    decipher.setAuthTag(bytes.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH))

    const content = Buffer.concat([decipher.update(bytes.subarray(IV_LENGTH + TAG_LENGTH)), decipher.final()])

    return JSON.parse(content.toString('utf8'))
  } catch {
    return undefined
  }
}

// Cursors are encrypted: clients can neither read nor forge them. `keys[0]` encrypts, every key decrypts.
const decodeCursor = (cursor: string, keys: Uint8Array[]): unknown => {
  for (const key of keys) {
    const payload = decipherCursor(cursor, key)

    if (payload !== undefined) {
      return payload
    }
  }

  return undefined
}

const encodeCursor = (payload: unknown, keys: [Uint8Array, ...Uint8Array[]]) => {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, keys[0], iv)
  const content = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])

  return Buffer.concat([iv, cipher.getAuthTag(), content]).toBase64({ alphabet: 'base64url', omitPadding: true })
}

export { decodeCursor, encodeCursor }
