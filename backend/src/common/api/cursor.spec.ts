import { randomBytes } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { decodeCursor, encodeCursor } from './cursor.ts'

const KEY_LENGTH = 32
// `MAX_BYTE - byte` differs from `byte` for every byte value, MAX_BYTE being odd.
const MAX_BYTE = 255

const createKey = () => {
  return new Uint8Array(randomBytes(KEY_LENGTH))
}

describe('cursor', () => {
  const key = createKey()
  const payload = { lastId: '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f' }

  it('should read back what it encoded', () => {
    expect(decodeCursor(encodeCursor(payload, [key]), [key])).toStrictEqual(payload)
  })

  it('should read a cursor encrypted before a key rotation', () => {
    expect(decodeCursor(encodeCursor(payload, [key]), [createKey(), key])).toStrictEqual(payload)
  })

  it('should encrypt with the first key only', () => {
    const cursor = encodeCursor(payload, [createKey(), key])

    expect(decodeCursor(cursor, [key])).toBeUndefined()
  })

  it('should refuse an altered cursor', () => {
    // A byte is altered rather than a character: the last character may only carry padding bits, ignored on decoding.
    const bytes = Uint8Array.fromBase64(encodeCursor(payload, [key]), { alphabet: 'base64url' })
    const lastIndex = bytes.length - 1
    const lastByte = bytes.at(lastIndex) ?? 0
    const altered = bytes.with(lastIndex, MAX_BYTE - lastByte).toBase64({ alphabet: 'base64url', omitPadding: true })

    expect(decodeCursor(altered, [key])).toBeUndefined()
  })

  it.for(['abc', '', '!!!'])('should refuse %j', (cursor) => {
    expect(decodeCursor(cursor, [key])).toBeUndefined()
  })

  it('should refuse a cursor encrypted with another key', () => {
    expect(decodeCursor(encodeCursor(payload, [createKey()]), [key])).toBeUndefined()
  })
})
