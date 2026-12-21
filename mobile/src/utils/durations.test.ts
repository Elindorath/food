import { describe, expect, it } from 'vitest'

import { isoDurationToMinutes, minutesToIsoDuration } from './durations'

describe('durations', () => {
  describe(isoDurationToMinutes, () => {
    it.for<[string, number]>([
      ['PT0S', 0],
      ['PT30M', 30],
      ['PT1H30M', 90],
      ['PT2H', 120],
      ['P1DT2H', 1_560],
      ['PT90S', 2],
      ['PT1M29.5S', 1],
    ])('should read %s as %i minutes', ([duration, minutes]) => {
      expect(isoDurationToMinutes(duration)).toBe(minutes)
    })

    it.for(['', 'P', 'PT', '30', 'P1Y', 'P2M', 'P1W', 'PT-5M', '1H'])('should have no minutes for %j', (duration) => {
      expect(isoDurationToMinutes(duration)).toBeUndefined()
    })
  })

  describe(minutesToIsoDuration, () => {
    it.for<[number | undefined, string | undefined]>([
      [20, 'PT20M'],
      [90, 'PT90M'],
      [0, undefined],
      [undefined, undefined],
    ])('should write %s minutes as %s', ([minutes, duration]) => {
      expect(minutesToIsoDuration(minutes)).toBe(duration)
    })
  })
})
