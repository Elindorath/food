import { describe, expect, it } from 'vitest'

import { generateId } from './generate-id'

const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u

describe(generateId, () => {
  it('should draw a UUIDv7 stamped with the current time', () => {
    const id = generateId()
    const timestamp = Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16)

    expect(id).toMatch(UUID_V7)
    expect(Math.abs(timestamp - Date.now())).toBeLessThan(1_000)
  })

  it('should draw a different id each time', () => {
    expect(generateId()).not.toBe(generateId())
  })
})
