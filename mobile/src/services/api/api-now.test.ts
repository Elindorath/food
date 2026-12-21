import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { apiNow } from './api-now'

describe(apiNow, () => {
  it('should keep the trailing zeros of the milliseconds', () => {
    expect.assertions(1)

    vi.useFakeTimers({ now: Temporal.Instant.from('2026-12-21T20:15:00.120Z').epochMilliseconds })
    onTestFinished(() => {
      vi.useRealTimers()
    })

    expect(apiNow()).toBe('2026-12-21T20:15:00.120Z')
  })
})
