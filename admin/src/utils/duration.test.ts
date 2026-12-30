import { describe, expect, it } from 'vitest'

import { toDuration, toMinutes } from './duration'

describe('durations', () => {
  it.for([['PT1H30M', 90], ['PT45S', 0.75], ['P1DT2H', 1_560], ['PT0S', 0]] as const)('should read %s as %d minutes', ([duration, minutes]) => {
    expect.hasAssertions()

    expect(toMinutes(duration)).toBe(minutes)
  })

  it('should read no duration as no minutes', () => {
    expect.hasAssertions()

    expect(toMinutes(null)).toBe(0)
  })

  it('should write minutes', () => {
    expect.hasAssertions()

    expect([toDuration(90), toDuration(0), toDuration(null)]).toStrictEqual(['PT90M', null, null])
  })
})
