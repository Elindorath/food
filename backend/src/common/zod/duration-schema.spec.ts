import { describe, expect, it } from 'vitest'

import { durationSchema } from './duration-schema.ts'

describe('durationSchema', () => {
  it.for([
    { expected: 'PT1H30M', value: 'PT90M' },
    { expected: 'PT25H', value: 'PT25H' },
    { expected: 'P8DT1M1.5S', value: 'P1W1DT61.5S' },
    { expected: 'PT0.000001S', value: 'PT0.0000019S' },
    { expected: 'PT0S', value: 'PT0S' },
  ])('should read $value as Postgres reads its interval back: $expected', ({ expected, value }) => {
    expect.assertions(1)

    expect(durationSchema.parse(value).toString()).toBe(expected)
  })

  it.for(['P1M', 'P1Y', '-PT1M', '90 minutes'])('should refuse %s', (value) => {
    expect.assertions(1)

    expect(durationSchema.safeParse(value).success).toBe(false)
  })
})
