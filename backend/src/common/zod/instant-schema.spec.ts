import { describe, expect, it } from 'vitest'

import { formatInstant, instantSchema, parseInstant } from './instant-schema.ts'

describe('instant-schema', () => {
  describe('instantSchema', () => {
    it('should accept an instant in UTC with milliseconds', () => {
      expect(instantSchema.safeParse('2026-12-09T10:00:00.123Z').success).toBe(true)
    })

    it.for(['2026-12-09T10:00:00Z', '2026-12-09T10:00:00.123+01:00', '2026-12-09T10:00:00.123456Z'])('should refuse %s', (value) => {
      expect(instantSchema.safeParse(value).success).toBe(false)
    })
  })

  describe(formatInstant, () => {
    it.for([
      { input: '2026-12-09T10:00:00Z', output: '2026-12-09T10:00:00.000Z' },
      { input: '2026-12-09T10:00:00.123456Z', output: '2026-12-09T10:00:00.123Z' },
    ])('should write $input as $output', ({ input, output }) => {
      expect(formatInstant(parseInstant(input))).toBe(output)
    })
  })
})
