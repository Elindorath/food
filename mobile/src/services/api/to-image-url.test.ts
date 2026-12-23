import { describe, expect, it } from 'vitest'

import { API_BASE_URL } from '@/utils/constants'

import { toImageUrl } from './to-image-url'

describe(toImageUrl, () => {
  it('should complete the address of a photo with that of the API', () => {
    expect(toImageUrl('/photos/p1?size=small')).toBe(`${API_BASE_URL}/photos/p1?size=small`)
  })

  it('should keep a full address, and give none without photo', () => {
    expect(toImageUrl('https://example.com/p1.jpg')).toBe('https://example.com/p1.jpg')
    expect(toImageUrl(null)).toBeUndefined()
  })
})
